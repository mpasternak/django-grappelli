/**
 * GRAPPELLI CONSTANCE
 * change list of django-constance
 * (a static file instead of an inline script, see Content Security Policy)
 */

(function($) {
    'use strict';

    $(document).ready(function() {
        grappelli.initDateAndTimePicker();
        // HACK: get rid of currently/change with URL–fields. F**K!!!
        $('p.url').each(function() {
            $(this).find("a").remove();
            var text = $(this).html();
            text = text.replace(/^\w*: /, "");
            text = text.replace(/<br>.*: /, "");
            $(this).html(text);
        });
        $('#grp-changelist.grp-editable').on('click', '.reset-link', function(e) {
            e.preventDefault();

            var field = $('#' + this.dataset.fieldId);
            var fieldType = this.dataset.fieldType;
            var defaultDate;

            if (fieldType === 'checkbox') {
                field.prop('checked', this.dataset.default === 'true');
            } else if (fieldType === 'date') {
                defaultDate = new Date(this.dataset.default * 1000);
                $('#' + this.dataset.fieldId).val(defaultDate.strftime(get_format('DATE_INPUT_FORMATS')[0]));
            } else if (fieldType === 'datetime') {
                defaultDate = new Date(this.dataset.default * 1000);
                $('#' + this.dataset.fieldId + '_0').val(defaultDate.strftime(get_format('DATE_INPUT_FORMATS')[0]));
                $('#' + this.dataset.fieldId + '_1').val(defaultDate.strftime(get_format('TIME_INPUT_FORMATS')[0]));
            } else {
                field.val(this.dataset.default);
            }
        });
    });

})(grp.jQuery);
