/**
 * GRAPPELLI CSV EXPORT
 * confirmation page of "Export selection as CSV"
 * (a static file instead of an inline script, see Content Security Policy)
 */

(function($) {
    'use strict';

    $(document).ready(function() {
        $("input").attr("autocomplete", "off");
        $('#select_all').on("click", function() {
            $("._fields").prop('checked', $(this).prop('checked'));
        });
    });

})(grp.jQuery);
