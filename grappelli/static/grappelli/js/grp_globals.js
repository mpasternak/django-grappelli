/**
 * GRAPPELLI GLOBALS
 * global variables used by Grappelli (needs to be loaded before grappelli.js)
 *
 * The values are read from the data-attributes of the script element
 * instead of an inline script, so that the admin works with a strict
 * Content Security Policy.
 */

(function() {
    'use strict';

    var data = document.getElementById("grp-globals").dataset;

    window.__admin_media_prefix__ = data.adminMediaPrefix;
    window.__admin_utc_offset__ = data.adminUtcOffset;

    window.grappelli = window.grappelli || {};
    window.ADMIN_URL = data.adminUrl;
    window.MODEL_URL_ARRAY = JSON.parse(data.modelUrlArray || "[]");
    window.DATE_FORMAT = data.dateFormat;
    window.TIME_FORMAT = data.timeFormat;
    window.DATETIME_FORMAT = data.datetimeFormat;
})();
