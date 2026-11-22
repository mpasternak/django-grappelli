/**
 * GRAPPELLI ADMIN DOCUMENTATION
 * initializes the pages of django.contrib.admindocs
 *
 * Configured with the data-attributes of the script element (instead of
 * inline scripts, see Content Security Policy).
 */

(function($) {
    'use strict';

    $(document).ready(function() {
        var data = document.getElementById("grp-admin-doc-constants").dataset;
        // move the ids of the headlines to anchors (because of the fixed header)
        if (data.anchors) {
            $("#grp-docutils-content").find(data.anchors).each(function() {
                var anchorId = $(this).attr("id");
                $(this).removeAttr("id");
                $("<span class='grp-anchor'></span>").attr("id", anchorId).insertBefore(this);
            });
        }
        if (data.collapsible === "true") {
            $("#grp-docutils-content .grp-group").grp_collapsible_group();
            $("#grp-docutils-content .grp-collapse").grp_collapsible();
        }
        if (data.fitTables === "true") {
            $('.rte .module').each(function() {
                var childWidth = $('.rte .module').children("table").outerWidth();
                $('.rte .module').css("width", childWidth);
            });
        }
    });

})(grp.jQuery);
