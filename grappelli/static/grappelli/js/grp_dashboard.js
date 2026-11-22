/**
 * GRAPPELLI DASHBOARD
 * (a static file instead of an inline script, see Content Security Policy)
 */

(function($) {
    'use strict';

    $(document).ready(function() {
        $("article#grp-content .grp-collapse").grp_collapsible();
    });

})(grp.jQuery);
