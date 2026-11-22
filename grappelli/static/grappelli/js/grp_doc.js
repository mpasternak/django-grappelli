/**
 * GRAPPELLI DOCUMENTATION (grp_doc)
 * (a static file instead of inline scripts, see Content Security Policy)
 */

(function($) {
    'use strict';

    $(document).ready(function() {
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
        $("a.grp-pulldown-handler").on("click", function() {
            var pulldownContainer = $(this).closest(".grp-pulldown-container");
            $(pulldownContainer).toggleClass("grp-pulldown-state-open").children(".grp-pulldown-content").toggle();
        });
        $("a.grp-pulldown-handler").on('mouseout', function() {
            $(this).blur();
        });
    });

})(grp.jQuery);
