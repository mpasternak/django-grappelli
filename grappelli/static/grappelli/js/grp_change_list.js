/**
 * GRAPPELLI CHANGE LIST
 * initializes the change list (search, filters and list_editable fields)
 *
 * The configuration is read from the data-attributes of the script element
 * instead of inline scripts, so that the change list works with a strict
 * Content Security Policy.
 */

(function($) {
    'use strict';

    var readList = function(data, key) {
        return JSON.parse(data[key] || "[]");
    };

    var initEditableFields = function(config) {
        var prefix = "form",
            results = $("div.grp-changelist-results"),
            urls = {
                related: config.relatedLookupUrl,
                m2m: config.m2mLookupUrl,
                autocomplete: config.autocompleteLookupUrl
            };

        grappelli.initDateAndTimePicker();
        $.each(readList(config, "relatedLookupFk"), function() {
            results
                .find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .grp_related_fk({lookup_url: urls.related});
        });
        $.each(readList(config, "relatedLookupM2m"), function() {
            results
                .find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .grp_related_m2m({lookup_url: urls.m2m});
        });
        $.each(readList(config, "relatedLookupGeneric"), function() {
            var content_type = this[0],
                object_id = this[1];
            results
                .find("input[name^='" + prefix + "'][name$='-" + this[1] + "']")
                .each(function() {
                    var ct_id = "#id_" + prefix + "-" + $(this).attr("id").split("-")[1] + "-" + content_type,
                        obj_id = "#id_" + prefix + "-" + $(this).attr("id").split("-")[1] + "-" + object_id;
                    $(this).grp_related_generic({content_type: ct_id, object_id: obj_id, lookup_url: urls.related});
                });
        });
        $.each(readList(config, "autocompleteFk"), function() {
            results
                .find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .each(function() {
                    $(this).grp_autocomplete_fk({
                        lookup_url: urls.related,
                        autocomplete_lookup_url: urls.autocomplete
                    });
                });
        });
        $.each(readList(config, "autocompleteM2m"), function() {
            results
                .find("input[name^='" + prefix + "'][name$='-" + this + "']")
                .each(function() {
                    $(this).grp_autocomplete_m2m({
                        lookup_url: urls.m2m,
                        autocomplete_lookup_url: urls.autocomplete
                    });
                });
        });
        $.each(readList(config, "autocompleteGeneric"), function() {
            var content_type = this[0],
                object_id = this[1];
            results
                .find("input[name^='" + prefix + "'][name$='-" + this[1] + "']")
                .each(function() {
                    var i = $(this).attr("id").match(/-\d+-/);
                    if (i) {
                        var ct_id = "#id_" + prefix + i[0] + content_type,
                            obj_id = "#id_" + prefix + i[0] + object_id;
                        $(this).grp_autocomplete_generic({
                            content_type: ct_id,
                            object_id: obj_id,
                            lookup_url: urls.related,
                            autocomplete_lookup_url: urls.autocomplete
                        });
                    }
                });
        });
        // reset actions select box
        $('.grp-changelist-actions select').val(-1);
        // find errors and move (because errors should be below form elements)
        $("ul.errorlist").each(function() {
            $(this).parents("td").append($(this));
        });
        // HACK: get rid of currently/change with URL–fields. F**K!!!
        $('p.url').each(function() {
            $(this).find("a").remove();
            var text = $(this).html();
            text = text.replace(/^\w*: /, "");
            text = text.replace(/<br>.*: /, "");
            $(this).html(text);
        });
        // HACK: remove input types
        if (config.cleanInputTypes === "True") {
            grappelli.cleanInputTypes();
        }
    };

    // check result list overflow (change lists with a filter sidebar)
    var initOverflowCheck = function() {
        var checkOverflow = function() {
            var resultModuleWidth = $('.grp-changelist-results').width(),
                resultTableWidth = $('.grp-changelist-results > table#result_list').width();
            if (resultTableWidth > (resultModuleWidth - 2)) {
                $('body').addClass('grp-result-overflow-scroll');
            } else {
                $('body').removeClass('grp-result-overflow-scroll');
            }
        };
        checkOverflow();
        $(window).on("resize", checkOverflow);
    };

    $(document).ready(function() {
        var script = document.getElementById("grp-change-list-constants");
        if (!script) {
            return;
        }
        var config = script.dataset;
        if (config.editable === "true") {
            initEditableFields(config);
            if (config.checkOverflow === "true") {
                initOverflowCheck();
            }
        }
        grappelli.initSearchbar();
        grappelli.initFilter(config.filterMethod || undefined);
        $('.add-another').on("click", function(e) {
            e.preventDefault();
            showAddAnotherPopup(this);
        });
    });

})(grp.jQuery);
