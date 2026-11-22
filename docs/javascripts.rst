.. |grappelli| replace:: Grappelli
.. |filebrowser| replace:: FileBrowser

.. _javascripts:

Javascripts
===========

Grappelli overwrites some javascripts (see `static/admin/js/`). All modifications are marked with `GRAPPELLI CUSTOM`.

.. _javascriptsdarktheme:

Dark Theme Toggle
-----------------

Grappelli ships no theme-switching javascript of its own. It loads Django's own ``admin/js/theme.js`` directly, unmodified, and includes Django's own ``admin/color_theme_toggle.html`` template for the toggle control in the header. Django's script is responsible for the whole ``auto``/``light``/``dark`` cycle: reading and writing the user's choice, and following the operating system's colour scheme when the choice is ``auto``. Grappelli's sass only supplies the colours the toggle switches between - see :ref:`Dark Theme <customizationdarktheme>` in Customization.

.. _javascriptscollapsibles:

Collapsibles
------------

The collapse/expand toggle for ``.grp-collapse`` blocks (fieldsets, stacked and tabular inline items, the navigation sidebar) is registered once as a delegated click handler on ``document`` by ``jquery.grp_collapsible.js``. Because the binding is delegated rather than attached to each ``.grp-collapse-handler`` at init time, ``.grp-collapse`` markup added to the page *after* load - for example inline rows loaded on demand by a custom template - toggles without any extra wiring. There is no need to call ``grp_collapsible()`` again on the injected markup; do so only if you rely on the ``on_init`` callback (used on the change form to auto-open a collapsible that contains validation errors).

.. _javascriptscsp:

Content Security Policy
-----------------------

|grappelli|'s templates do not contain inline ``<script>`` elements, inline event handlers (``onclick="..."``) or ``javascript:`` URLs (with the exception of the bookmarklets of ``django.contrib.admindocs``, which only work as ``javascript:`` URLs - as with Django's own admin). The admin therefore works with a `Content Security Policy <https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP>`_ restricting scripts to ``'self'``, e.g. with Django's ``ContentSecurityPolicyMiddleware`` (Django 6.0+):

.. code-block:: python

    from django.utils.csp import CSP

    MIDDLEWARE = [
        # ...
        "django.middleware.csp.ContentSecurityPolicyMiddleware",
    ]

    SECURE_CSP = {
        "default-src": [CSP.SELF],
        "img-src": [CSP.SELF, "data:"],
        "style-src": [CSP.SELF, CSP.UNSAFE_INLINE],
    }

.. note::
    Some templates still use inline ``style`` attributes (e.g. ``style="display:none"``), so ``style-src`` currently needs ``'unsafe-inline'``.

Like with Django's admin, the configuration needed by the javascripts (URLs, related lookup and autocomplete fields, settings) is passed with ``data-*`` attributes of the ``<script>`` elements (and of the inline groups) and read by static files:

* ``grappelli/js/grp_globals.js``: global variables like ``ADMIN_URL``, ``MODEL_URL_ARRAY`` or ``DATE_FORMAT`` (``admin/base.html``)
* ``grappelli/js/grp_change_form.js``: change form and inlines (``admin/change_form.html``, ``admin/edit_inline/stacked.html``, ``admin/edit_inline/tabular.html``)
* ``grappelli/js/grp_change_list.js``: change lists
* ``grappelli/js/grp_dashboard.js``, ``grp_admin_doc.js``, ``grp_doc.js``, ``grp_csv_export.js``, ``grp_constance.js``: the remaining pages

If you override one of these templates, keep the ``<script>`` element with its ``data-*`` attributes (or call ``{{ block.super }}``).

Customizing the change form
+++++++++++++++++++++++++++

The blocks ``js_remove_url``, ``js_rearrange_inlines`` and ``js_clean_input_types`` of ``admin/change_form.html`` used to contain javascript. They are now switches: override a block with an empty block in order to disable the corresponding hack:

.. code-block:: html+django

    {% extends "admin/change_form.html" %}
    {% block js_remove_url %}{% endblock %}

Customizing inlines
+++++++++++++++++++

The block ``grp_inline_options`` of the inline templates has been removed. In order to change the options of ``grp_inline`` (e.g. the callbacks ``onAfterAdded`` or ``onBeforeRemoved``), listen to the event ``grp:inline-options`` with a static javascript file. The event is triggered on the inline group right before ``grp_inline`` is initialized:

.. code-block:: javascript

    (function($) {
        $(document).on("grp:inline-options", function(event, options, group) {
            var onAfterAdded = options.onAfterAdded;
            options.onAfterAdded = function(form) {
                onAfterAdded(form);
                // your code goes here
            };
        });
    })(grp.jQuery);

Nonces for your own inline scripts
++++++++++++++++++++++++++++++++++

If you need inline scripts or styles with your own templates, use a `nonce <https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/nonce>`_ with the templatetag ``grp_csp_nonce``. It renders a ``nonce`` attribute if a nonce is available (and nothing otherwise). It works with Django's ``ContentSecurityPolicyMiddleware`` (Django 6.0+, add ``CSP.NONCE`` to your policy) as well as with `django-csp <https://github.com/mozilla/django-csp>`_:

.. code-block:: html+django

    {% load grp_tags %}
    <script{% grp_csp_nonce %}>
        ...
    </script>
