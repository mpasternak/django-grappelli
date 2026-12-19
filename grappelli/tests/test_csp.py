# coding: utf-8

"""
Content Security Policy (CSP) support, see #1019.

Grappelli's admin templates must not contain inline scripts, inline event
handlers or "javascript:" URLs, so that the admin works with a strict
policy like ``script-src 'self'``.
"""

import json
import unittest
from html.parser import HTMLParser

import django
from django.conf import settings
from django.contrib import admin
from django.contrib.auth.models import User
from django.template import Context, Template
from django.test import RequestFactory, TestCase
from django.test.utils import override_settings
from django.urls import include, path
from django.utils import timezone

from grappelli.tests.models import Category, Entry

DJANGO_HAS_CSP = django.VERSION >= (6, 0)

# grappelli has to precede django.contrib.admin, otherwise the admin templates
# of django (and not the ones of grappelli) are being used
INSTALLED_APPS_GRAPPELLI_FIRST = ["grappelli"] + [app for app in settings.INSTALLED_APPS if app != "grappelli"]


# ADMIN SETUP: inlines, list_editable and related lookups/autocompletes
class CSPAdminSite(admin.AdminSite):
    active = False

    def has_permission(self, request):
        return self.active and super().has_permission(request)


site = CSPAdminSite(name="admin")


class EntryStackedInline(admin.StackedInline):
    model = Entry
    fk_name = "category"
    fields = ("title", "date", "user")
    raw_id_fields = ("user",)
    related_lookup_fields = {"fk": ["user"]}
    extra = 1


class EntryTabularInline(admin.TabularInline):
    model = Entry
    fk_name = "category_alt"
    fields = ("title", "date", "category", "user")
    raw_id_fields = ("category", "user")
    autocomplete_lookup_fields = {"fk": ["category"]}
    extra = 1


class CategoryOptions(admin.ModelAdmin):
    list_display = ("id", "name")
    list_display_links = ("id",)
    list_editable = ("name",)
    list_filter = ("name",)
    search_fields = ("name",)
    inlines = [EntryStackedInline, EntryTabularInline]


class EntryOptions(admin.ModelAdmin):
    list_display = ("id", "title", "category")
    list_editable = ("category",)
    list_filter = ("category",)
    raw_id_fields = ("category", "category_alt", "user")
    related_lookup_fields = {"fk": ["category_alt"]}
    autocomplete_lookup_fields = {"fk": ["category"]}


site.register(Category, CategoryOptions)
site.register(Entry, EntryOptions)
site.register(User)


class ActiveSiteMixin:
    """
    The related lookups search the ModelAdmin in all admin sites, so the
    admin site of this module only grants access while its tests run,
    otherwise its ModelAdmins would leak into other test modules.
    """

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        site.active = True

    @classmethod
    def tearDownClass(cls):
        site.active = False
        super().tearDownClass()


urlpatterns = [
    path("admin/", site.urls),
    path("grappelli/", include("grappelli.urls")),
]


class ScriptParser(HTMLParser):
    """
    Collect <script> and <style> elements, inline event handlers and
    "javascript:" URLs of a document.
    """

    def __init__(self):
        super().__init__()
        self.scripts = []
        self.styles = []
        self.event_handlers = []
        self.javascript_urls = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script":
            self.scripts.append(attrs)
        if tag == "style":
            self.styles.append(attrs)
        for name, value in attrs.items():
            if name.startswith("on"):
                self.event_handlers.append((tag, name, value))
            if name in ("href", "src", "action") and (value or "").strip().lower().startswith("javascript:"):
                self.javascript_urls.append((tag, name, value))


def parse(html):
    parser = ScriptParser()
    parser.feed(html)
    parser.close()
    return parser


@override_settings(ROOT_URLCONF=__name__)
@override_settings(INSTALLED_APPS=INSTALLED_APPS_GRAPPELLI_FIRST)
class CSPTemplatesTests(ActiveSiteMixin, TestCase):

    def setUp(self):
        self.superuser = User.objects.create_superuser("Superuser001", "superuser001@example.com", "superuser001")
        self.category = Category.objects.create(name="Category No 1")
        self.entry = Entry.objects.create(title="Entry No 1", category=self.category, category_alt=self.category, date=timezone.now(), user=self.superuser)

    def get(self, url, status_code=200, **params):
        response = self.client.get(url, params)
        self.assertEqual(response.status_code, status_code)
        return response

    def assertCSPCompatible(self, response):
        """
        No inline scripts, inline event handlers or javascript: URLs
        """
        page = parse(response.content.decode())
        self.assertTrue(page.scripts, "no scripts found")
        inline_scripts = [attrs for attrs in page.scripts if not attrs.get("src")]
        self.assertEqual(inline_scripts, [], "inline <script> found")
        self.assertEqual(page.event_handlers, [], "inline event handler found")
        self.assertEqual(page.javascript_urls, [], "javascript: URL found")
        return page

    def get_script(self, page, script_id):
        scripts = [attrs for attrs in page.scripts if attrs.get("id") == script_id]
        self.assertEqual(len(scripts), 1, "script #%s not found" % script_id)
        return scripts[0]

    def test_login(self):
        response = self.get("/admin/login/")
        self.assertCSPCompatible(response)

    def test_index(self):
        self.client.force_login(self.superuser)
        page = self.assertCSPCompatible(self.get("/admin/"))
        # globals (formerly an inline script of admin/base.html)
        globals_ = self.get_script(page, "grp-globals")
        self.assertTrue(globals_["src"].endswith("grappelli/js/grp_globals.js"))
        self.assertEqual(globals_["data-admin-url"], "/admin/")
        self.assertEqual(globals_["data-date-format"], "%Y-%m-%d")
        model_urls = json.loads(globals_["data-model-url-array"])
        self.assertIn("grappelli.category", ["%(app)s.%(model)s" % ct for ct in model_urls.values()])

    def test_changelist(self):
        self.client.force_login(self.superuser)
        options = site._registry[Entry]
        self.addCleanup(setattr, options, "change_list_template", options.change_list_template)
        for template in (
            "admin/change_list.html",
            "admin/change_list_filter_confirm.html",
            "admin/change_list_filter_sidebar.html",
            "admin/change_list_filter_confirm_sidebar.html",
        ):
            with self.subTest(template=template):
                options.change_list_template = template
                response = self.get("/admin/grappelli/entry/")
                self.assertTemplateUsed(response, template)
                page = self.assertCSPCompatible(response)
                config = self.get_script(page, "grp-change-list-constants")
                self.assertTrue(config["src"].endswith("grappelli/js/grp_change_list.js"))
                self.assertEqual(config["data-editable"], "true")
                self.assertEqual(json.loads(config["data-autocomplete-fk"]), ["category"])
                self.assertEqual(json.loads(config["data-related-lookup-fk"]), ["category_alt"])
                self.assertEqual(config["data-related-lookup-url"], "/grappelli/lookup/related/")
                self.assertEqual(config.get("data-filter-method"), "confirm" if "confirm" in template else None)

    def test_changelist_search_and_filter(self):
        self.client.force_login(self.superuser)
        response = self.get("/admin/grappelli/category/", q="Category", name="Category No 1")
        self.assertCSPCompatible(response)

    def test_change_form(self):
        self.client.force_login(self.superuser)
        response = self.get("/admin/grappelli/entry/%s/change/" % self.entry.pk)
        page = self.assertCSPCompatible(response)
        config = self.get_script(page, "grp-change-form-constants")
        self.assertTrue(config["src"].endswith("grappelli/js/grp_change_form.js"))
        self.assertEqual(json.loads(config["data-related-lookup-fk"]), ["category_alt"])
        self.assertEqual(json.loads(config["data-autocomplete-fk"]), ["category"])
        self.assertEqual(json.loads(config["data-related-lookup-generic"]), [])
        self.assertEqual(config["data-autocomplete-lookup-url"], "/grappelli/lookup/autocomplete/")
        self.assertEqual(config["data-remove-url"], "true")
        self.assertEqual(config["data-rearrange-inlines"], "true")
        self.assertEqual(config["data-clean-input-types"], "True")
        self.assertNotIn("data-autofocus-form", config)

    def test_change_form_script_order(self):
        """
        grp_change_form.js comes after the form media: RelatedObjectLookups.js
        triggers "change" on the content type selects when the page is ready,
        which would clear the object id of the generic lookups if they were
        initialized before.
        """
        self.client.force_login(self.superuser)
        response = self.get("/admin/grappelli/entry/%s/change/" % self.entry.pk)
        sources = [attrs.get("src", "") for attrs in parse(response.content.decode()).scripts]
        lookups = [i for i, src in enumerate(sources) if src.endswith("admin/js/admin/RelatedObjectLookups.js")]
        change_form = [i for i, src in enumerate(sources) if src.endswith("grappelli/js/grp_change_form.js")]
        self.assertTrue(lookups and change_form)
        self.assertLess(lookups[0], change_form[0])

    def test_add_form(self):
        self.client.force_login(self.superuser)
        response = self.get("/admin/grappelli/entry/add/")
        page = self.assertCSPCompatible(response)
        config = self.get_script(page, "grp-change-form-constants")
        self.assertEqual(config["data-autofocus-form"], "form#entry_form")

    def test_change_form_inlines(self):
        self.client.force_login(self.superuser)
        response = self.get("/admin/grappelli/category/%s/change/" % self.category.pk)
        self.assertCSPCompatible(response)

        class InlineParser(HTMLParser):
            groups = {}

            def handle_starttag(self, tag, attrs):
                attrs = dict(attrs)
                if "data-grp-inline" in attrs:
                    self.groups[attrs["data-inline-prefix"]] = attrs

        parser = InlineParser()
        parser.feed(response.content.decode())
        stacked = parser.groups["entries"]
        tabular = parser.groups["entriesalt"]
        self.assertEqual(stacked["data-grp-inline"], "stacked")
        self.assertEqual(json.loads(stacked["data-related-lookup-fk"]), ["user"])
        self.assertEqual(json.loads(stacked["data-autocomplete-fk"]), [])
        self.assertEqual(tabular["data-grp-inline"], "tabular")
        self.assertEqual(json.loads(tabular["data-autocomplete-fk"]), ["category"])
        self.assertNotIn("data-sortable-field-name", tabular)

    def test_delete_confirmation(self):
        self.client.force_login(self.superuser)
        response = self.get("/admin/grappelli/entry/%s/delete/" % self.entry.pk)
        self.assertCSPCompatible(response)

    def test_password_change(self):
        self.client.force_login(self.superuser)
        response = self.get("/admin/password_change/")
        self.assertCSPCompatible(response)

    def test_related_lookup_popup(self):
        self.client.force_login(self.superuser)
        response = self.get("/admin/grappelli/category/", _popup=1, _to_field="id")
        self.assertCSPCompatible(response)


class CSPNonceTagTests(TestCase):
    """
    {% grp_csp_nonce %} for (custom) inline scripts and styles
    """

    template = Template("{% load grp_tags %}<script{% grp_csp_nonce %}></script>")

    def render(self, request=None, **context):
        return self.template.render(Context(dict(context, request=request)))

    def test_without_csp(self):
        self.assertEqual(self.render(), "<script></script>")
        self.assertEqual(self.render(RequestFactory().get("/")), "<script></script>")

    def test_context_variable(self):
        # e.g. Django's context processor django.template.context_processors.csp
        self.assertEqual(self.render(csp_nonce="abc123"), '<script nonce="abc123"></script>')

    def test_django_csp(self):
        # django-csp sets request.csp_nonce
        request = RequestFactory().get("/")
        request.csp_nonce = "abc123"
        self.assertEqual(self.render(request), '<script nonce="abc123"></script>')

    def test_escaping(self):
        self.assertEqual(self.render(csp_nonce='"><'), '<script nonce="&quot;&gt;&lt;"></script>')

    @unittest.skipUnless(DJANGO_HAS_CSP, "Django >= 6.0 required")
    def test_django_csp_middleware(self):
        from django.http import HttpResponse
        from django.middleware.csp import ContentSecurityPolicyMiddleware
        from django.utils.csp import CSP

        request = RequestFactory().get("/")

        def view(request):
            # the nonce is lazy, it must be evaluated by the template tag
            return HttpResponse(self.render(request))

        policy = {"script-src": [CSP.SELF, CSP.NONCE]}
        with self.settings(SECURE_CSP=policy):
            response = ContentSecurityPolicyMiddleware(view)(request)
        nonce = str(request._csp_nonce)
        self.assertTrue(nonce)
        self.assertEqual(response.content.decode(), '<script nonce="%s"></script>' % nonce)
        self.assertEqual(response["Content-Security-Policy"], "script-src 'self' 'nonce-%s'" % nonce)


@unittest.skipUnless(DJANGO_HAS_CSP, "Django >= 6.0 required")
@override_settings(ROOT_URLCONF=__name__)
@override_settings(INSTALLED_APPS=INSTALLED_APPS_GRAPPELLI_FIRST)
class CSPMiddlewareTests(ActiveSiteMixin, TestCase):
    """
    The admin with Django's ContentSecurityPolicyMiddleware and a strict
    policy without nonces
    """

    def setUp(self):
        self.superuser = User.objects.create_superuser("Superuser001", "superuser001@example.com", "superuser001")
        self.category = Category.objects.create(name="Category No 1")

    def test_strict_policy(self):
        from django.utils.csp import CSP

        middleware = settings.MIDDLEWARE + ["django.middleware.csp.ContentSecurityPolicyMiddleware"]
        policy = {"default-src": [CSP.SELF]}
        self.client.force_login(self.superuser)
        with self.settings(MIDDLEWARE=middleware, SECURE_CSP=policy):
            for url in (
                "/admin/",
                "/admin/grappelli/category/",
                "/admin/grappelli/category/%s/change/" % self.category.pk,
            ):
                with self.subTest(url=url):
                    response = self.client.get(url)
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response["Content-Security-Policy"], "default-src 'self'")
                    page = parse(response.content.decode())
                    self.assertEqual([attrs for attrs in page.scripts if not attrs.get("src")], [])
                    self.assertEqual(page.event_handlers, [])
