/**
 * GRAPPELLI CHANGE FORM
 * initializes the change form and its inlines
 *
 * The configuration is read from data-attributes (of the script element
 * and the inline groups) instead of inline scripts, so that the change
 * form works with a strict Content Security Policy.
 */

(function($) {
    'use strict';

    var readList = function(data, key) {
        return JSON.parse(data[key] || "[]");
    };

    var isEnabled = function(value) {
        value = String(value || "").trim();
        return value !== "" && value.toLowerCase() !== "false";
    };

    var readLookupFields = function(data) {
        return {
            related_fk: readList(data, "relatedLookupFk"),
            related_m2m: readList(data, "relatedLookupM2m"),
            related_generic: readList(data, "relatedLookupGeneric"),
            autocomplete_fk: readList(data, "autocompleteFk"),
            autocomplete_m2m: readList(data, "autocompleteM2m"),
            autocomplete_generic: readList(data, "autocompleteGeneric")
        };
    };

    var initChangeForm = function(config, urls) {
        var fields = readLookupFields(config);

        grappelli.initDateAndTimePicker();
        $("#grp-content-container [data-grp-tabs]").grp_tabs();
        $("#grp-content-container .grp-group").grp_collapsible_group();
        $("#grp-content-container .grp-collapse").grp_collapsible({
            on_init: function(elem, options) {
                // open collapse (and all collapse parents) in case of errors
                if (elem.find("ul.errorlist").length > 0) {
                    elem.removeClass("grp-closed")
                        .addClass("grp-open");
                    elem.parents(".grp-collapse")
                        .removeClass("grp-closed")
                        .addClass("grp-open");
                }
            }
        });
        $.each(fields.related_fk, function() {
            $("#id_" + this).grp_related_fk({lookup_url: urls.related});
        });
        $.each(fields.related_m2m, function() {
            $("#id_" + this).grp_related_m2m({lookup_url: urls.m2m});
        });
        $.each(fields.related_generic, function() {
            var content_type = "#id_" + this[0],
                object_id = "#id_" + this[1];
            $(object_id).grp_related_generic({content_type: content_type, object_id: object_id, lookup_url: urls.related});
        });
        $.each(fields.autocomplete_fk, function() {
            $("#id_" + this).grp_autocomplete_fk({
                lookup_url: urls.related,
                autocomplete_lookup_url: urls.autocomplete
            });
        });
        $.each(fields.autocomplete_m2m, function() {
            $("#id_" + this).grp_autocomplete_m2m({
                lookup_url: urls.m2m,
                autocomplete_lookup_url: urls.autocomplete
            });
        });
        $.each(fields.autocomplete_generic, function() {
            var content_type = "#id_" + this[0],
                object_id = "#id_" + this[1];
            $(object_id).grp_autocomplete_generic({
                content_type: content_type,
                object_id: object_id,
                lookup_url: urls.related,
                autocomplete_lookup_url: urls.autocomplete
            });
        });
        $("a#grp-open-all").on("click", function(e) {
            e.preventDefault();
            $("#grp-content .grp-collapse-handler").each(function() {
                $(this).parent(".grp-collapse").removeClass("grp-closed").addClass("grp-open");
            });
        });
        $("a#grp-close-all").on("click", function(e) {
            e.preventDefault();
            $("#grp-content .grp-collapse-handler").each(function() {
                $(this).parent(".grp-collapse").removeClass("grp-open").addClass("grp-closed");
            });
        });
        // HACK: get rid of currently/change with URL–fields. F**K!!!
        if (isEnabled(config.removeUrl)) {
            $('p.url').each(function() {
                $(this).find("a").remove();
                var text = $(this).html();
                text = text.replace(/^\w*: /, "");
                text = text.replace(/<br>.*: /, "");
                $(this).html(text);
            });
        }
        // HACK: rearrange inlines
        if (isEnabled(config.rearrangeInlines)) {
            $('div.grp-group').each(function() {
                var placeholder = $("fieldset.placeholder." + $(this).attr("id"));
                if (placeholder.length) {
                    $(placeholder).replaceWith($(this));
                }
            });
        }
        // HACK: remove input types
        if (config.cleanInputTypes === "True") {
            grappelli.cleanInputTypes();
        }

        // popups
        $('.add-another').on("click", function(e) {
            e.preventDefault();
            showAddAnotherPopup(this);
        });
        // focus the first field when adding an object
        if (config.autofocusForm) {
            $(config.autofocusForm).find(':input:visible:enabled:first').focus();
        }
    };

    /**
     * Inlines (stacked and tabular). Each inline group carries its own
     * configuration with data-grp-inline="stacked|tabular".
     */
    var initRelatedInlineFields = function(container, prefix, fields, urls) {
        var genericIds = function(input, content_type, object_id) {
            var i = $(input).attr("id").match(/(?:-\d+)?(-\d+-)/);
            if (i) {
                return {
                    content_type: "#id_" + prefix + i[1] + content_type,
                    object_id: "#id_" + prefix + i[1] + object_id
                };
            }
            return null;
        };
        $.each(fields.related_fk, function() {
            container.find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .grp_related_fk({lookup_url: urls.related});
        });
        $.each(fields.related_m2m, function() {
            container.find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .grp_related_m2m({lookup_url: urls.m2m});
        });
        $.each(fields.related_generic, function() {
            var content_type = this[0],
                object_id = this[1];
            container.find("input[name^='" + prefix + "'][name$='-" + this[1] + "']")
                .each(function() {
                    var ids = genericIds(this, content_type, object_id);
                    if (ids) {
                        $(this).grp_related_generic({content_type: ids.content_type, object_id: ids.object_id, lookup_url: urls.related});
                    }
                });
        });
        $.each(fields.autocomplete_fk, function() {
            container.find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .each(function() {
                    $(this).grp_autocomplete_fk({
                        lookup_url: urls.related,
                        autocomplete_lookup_url: urls.autocomplete
                    });
                });
        });
        $.each(fields.autocomplete_m2m, function() {
            container.find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .each(function() {
                    $(this).grp_autocomplete_m2m({
                        lookup_url: urls.m2m,
                        autocomplete_lookup_url: urls.autocomplete
                    });
                });
        });
        $.each(fields.autocomplete_generic, function() {
            var content_type = this[0],
                object_id = this[1];
            container.find("input[name^='" + prefix + "'][name$='-" + this[1] + "']")
                .each(function() {
                    var ids = genericIds(this, content_type, object_id);
                    if (ids) {
                        $(this).grp_autocomplete_generic({
                            content_type: ids.content_type,
                            object_id: ids.object_id,
                            lookup_url: urls.related,
                            autocomplete_lookup_url: urls.autocomplete
                        });
                    }
                });
        });
    };

    var initSortableInline = function(group, type, config) {
        var sortable_field_name = config.sortableFieldName,
            sortable_excludes = readList(config, "sortableExcludes"),
            tabular = (type === "tabular"),
            items = group.children(tabular ? "div.grp-table" : "div.grp-items");

        items.sortable({
            handle: "a.grp-drag-handler",
            items: "div.grp-dynamic-form",
            axis: "y",
            appendTo: 'parent',
            forceHelperSize: true,
            placeholder: 'grp-module ui-sortable-placeholder',
            forcePlaceholderSize: true,
            containment: items,
            tolerance: 'pointer',
            start: function(evt, ui) {
                if (!tabular) {
                    ui.placeholder.height(ui.item.height() + 12);
                    return;
                }
                var row = $("<div class='grp-tr'></div>"),
                    len = ui.item.find("div.grp-tr").children("div.grp-td").length;
                for (var i = 0; i < len; i++) {
                    $("<div class='grp-td'>&nbsp;</div>")
                        .css("height", (ui.item.outerHeight() + 12) + "px")
                        .appendTo(row);
                }
                ui.placeholder.addClass("grp-tbody grp-module").append(row);
            },
            stop: function(evt, ui) {
                if (!tabular) {
                    return;
                }
                var lastScrollTop = $(window).scrollTop();
                // Toggle div.table twice to remove webkits border-spacing bug
                items.toggle().toggle();
                $(window).scrollTop(lastScrollTop);
            }
        });
        /*
        Enables changing the sort order manually on sort field change
        - Top entry is 0
        - Last entry is n-1. Or any number that equals or is greater than n.
        - Sortables without a value (extra forms) are not respected. If they are at the end, they stay there.
        - Non-Number and negative numbers are being ignored.
        - It does not cleans up the order field values on change (just like dragging does not do that).
        */
        $.fn.grp_reverse_list = [].reverse;
        group
            .find((tabular ? "div.grp-td." : "div.grp-row.") + sortable_field_name + " :input")
            .each(function(i, item) {
                $(item).on('change', function(event) {
                    var name = $(item).attr("name").split("-").pop();
                    if (!tabular && name !== sortable_field_name) {
                        return;
                    }
                    var desired_index = $(event.target).val() * 1;
                    if (!isNaN(desired_index) && desired_index >= 0) {
                        var rowSelector = tabular ? 'div.grp-tbody.grp-dynamic-form' : 'div.grp-dynamic-form',
                            tableSelector = tabular ? 'div.grp-module.grp-table.ui-sortable' : 'div.grp-items.ui-sortable',
                            highlightSelector = tabular ? 'div.grp-td' : 'h3,div.grp-row';
                        var $row = $(event.target).parents(rowSelector);
                        var $table = $row.parents(tableSelector);
                        $row.detach();
                        var $row_desired = $table.children(rowSelector).get(desired_index);
                        if ($row_desired) {
                            $row.insertBefore($row_desired);
                        } else {
                            // FIXME: this appends the new row to the very end of the table.
                            // instead, it should be added after the last row with values.
                            $table.append($row);
                        }
                        $row.find(highlightSelector).effect('highlight', {color: "#ffffcc"}, 2000);
                    }
                });
            });
        $(config.formSelector).on("submit", function() {
            var i = 0;
            group.find(tabular ? "div.grp-tbody.grp-dynamic-form" : "div.grp-dynamic-form").each(function() {
                var fields = $(this).find((tabular ? "div.grp-td" : "fieldset") + " :input[type!=radio][type!=checkbox],input:checked,input[type=file]"),
                    submit_values = false,
                    has_value;
                $(fields).each(function() {
                    // position is being updated if
                    // a) the field has a value
                    // b) if the field is not exluded with sortable_excludes (e.g. with default values)
                    has_value = $(this).val() || ($(this).attr('type') == 'file' && $(this).siblings('a').length);
                    if (has_value && $(this).attr("name") && $.inArray($(this).attr("name").split("-").pop(), sortable_excludes) == -1) {
                        submit_values = true;
                    }
                });
                if (submit_values) {
                    $(this).find("input[name$='-" + sortable_field_name + "']").val(i);
                    i++;
                }
            });
        });
    };

    var initInline = function(group, urls) {
        var config = group.get(0).dataset,
            type = config.grpInline,
            prefix = config.inlinePrefix,
            fields = readLookupFields(config),
            tabular = (type === "tabular"),
            forms = group.children(tabular ? "div.grp-table" : "div.grp-items").children("div:not(.grp-empty-form)");

        initRelatedInlineFields(forms, prefix, fields, urls);

        var options = {
            prefix: prefix,
            onAfterAdded: function(form) {
                grappelli.reinitDateTimeFields(form);
                grappelli.updateSelectFilter(form);
                initRelatedInlineFields(form, prefix, fields, urls);
                if (!tabular) {
                    form.grp_collapsible();
                    form.find(".grp-collapse").grp_collapsible();
                }
            }
        };
        // Customize the options of grp_inline (e.g. callbacks) with
        // $(document).on("grp:inline-options", function(event, options, group) {...});
        group.trigger("grp:inline-options", [options, group]);
        group.grp_inline(options);

        if (config.sortableFieldName) {
            initSortableInline(group, type, config);
        }
    };

    $(document).ready(function() {
        var script = document.getElementById("grp-change-form-constants");
        if (!script) {
            return;
        }
        var config = script.dataset,
            urls = {
                related: config.relatedLookupUrl,
                m2m: config.m2mLookupUrl,
                autocomplete: config.autocompleteLookupUrl
            };
        initChangeForm(config, urls);
        $("[data-grp-inline]").each(function() {
            initInline($(this), urls);
        });
    });

})(grp.jQuery);
