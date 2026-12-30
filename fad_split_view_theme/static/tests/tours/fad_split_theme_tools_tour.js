import { registry } from "@web/core/registry";

const row = (name) => `.o_list_view .o_data_row:contains(${name})`;
const rightClick = {
    run({ anchor }) {
        const { x, y } = anchor.getBoundingClientRect();
        anchor.dispatchEvent(
            new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x + 5, clientY: y + 5 })
        );
    },
};
const menuItem = (label) => `.fad_record_menu button:contains(${label})`;

registry.category("web_tour.tours").add("fad_split_theme_list_tools_tour", {
    steps: () => [
        { content: "Filter of a column", trigger: ".fad_filter input[aria-label=Name]", run: "edit alpha" },
        { trigger: ".fad_filter input[aria-label=Name]", run: "press Enter" },
        { trigger: ".o_list_view:not(:has(.o_data_row:contains(Fad Beta))) .fad_chip:contains(alpha)" },
        { trigger: ".o_searchview_facet:contains(Name: alpha)" },
        { content: "A second word is an alternative", trigger: ".fad_filter input[aria-label=Name]", run: "edit beta" },
        { trigger: ".fad_filter input[aria-label=Name]", run: "press Enter" },
        { trigger: row("Fad Beta") },
        { trigger: ".o_list_view:not(:has(.o_data_row:contains(Fad Gamma)))" },
        { trigger: ".fad_tab:contains(All)", run: "click" },
        { trigger: row("Fad Gamma") },
        { trigger: ".o_list_view:not(:has(.fad_chip))" },

        { content: "Pin a filter as a tab", trigger: ".o_searchview_dropdown_toggler", run: "click" },
        { trigger: ".o_filter_menu .dropdown-item:contains(Archived) .fad_pin", run: "click" },
        { trigger: ".fad_tab:contains(Archived)", run: "click" },
        { trigger: ".fad_tab.active:contains(Archived)" },
        { trigger: ".o_list_view:not(:has(.o_data_row:contains(Fad Alpha)))" },
        { trigger: ".fad_tab:contains(All)", run: "click" },
        { trigger: row("Fad Alpha") },

        { content: "Columns", trigger: ".o_optional_columns_dropdown button", run: "click" },
        { trigger: ".fad_columns .fad_numbers input", run: "click" },
        { trigger: ".fad_row_numbers .o_list_table" },
        { trigger: ".fad_columns .fad_freeze input", run: "click" },
        { trigger: ".fad_freeze_first .o_list_table" },
        {
            trigger: ".fad_column[data-name=phone] .fad_column_handle",
            run: "drag_and_drop .fad_column[data-name=name] .fad_column_handle",
        },
        { trigger: ".o_list_table thead th.o_list_record_selector + th[data-name=phone]" },
        { trigger: ".o_optional_columns_dropdown button", run: "click" },

        { content: "Files of a record", trigger: `${row("Fad Alpha")} .fad_files:contains(1)`, run: "click" },
        { trigger: ".fad_file:contains(fad.txt)" },
        { trigger: ".o_last_breadcrumb_item", run: "click" },

        { content: "Quick open", trigger: `${row("Fad Beta")} td[name=name]`, ...rightClick },
        { trigger: menuItem("Quick Open"), run: "click" },
        { trigger: ".modal .o_field_widget[name=name] .o_input:value(Fad Beta)", run: "edit Fad Beta Two" },
        { trigger: ".modal .o_form_button_save", run: "click" },
        { trigger: row("Fad Beta Two") },
        { content: "Duplicate", trigger: `${row("Fad Beta Two")} td[name=name]`, ...rightClick },
        { trigger: menuItem("Duplicate"), run: "click" },
        { trigger: row("copy") },
        { content: "Archive", trigger: `${row("copy")} td[name=name]`, ...rightClick },
        { trigger: menuItem("Archive"), run: "click" },
        { trigger: ".modal .btn-primary:contains(Archive)", run: "click" },
        { trigger: "body:not(:has(.modal)) .o_list_view:not(:has(.o_data_row:contains(copy)))" },
        { content: "Delete", trigger: `${row("Fad Gamma")} td[name=name]`, ...rightClick },
        { trigger: menuItem("Delete"), run: "click" },
        { trigger: ".modal .btn-primary:contains(Delete)", run: "click" },
        { trigger: "body:not(:has(.modal)) .o_list_view:not(:has(.o_data_row:contains(Fad Gamma)))" },
    ],
});

const cell = (line, label) => `.fad_batch tbody tr:eq(${line}) input[aria-label=${label}]`;

registry.category("web_tour.tours").add("fad_split_theme_batch_tour", {
    steps: () => [
        { trigger: ".fad_batch_button", run: "click" },
        {
            content: "Lines of a spreadsheet",
            trigger: cell(0, "Name"),
            run({ anchor }) {
                const clipboardData = new DataTransfer();
                clipboardData.setData("text/plain", "Fad One\t111\tIndonesia\nFad Two\t222\tNowhere\n");
                anchor.dispatchEvent(
                    new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData })
                );
            },
        },
        { trigger: ".fad_batch_create:contains(Create 2 records)", run: "click" },
        { content: "One line is refused: nothing is created", trigger: ".fad_batch .alert:contains(Line 2)" },
        { trigger: ".fad_batch tr.fad_invalid" },
        { trigger: cell(1, "Country"), run: "edit Japan" },
        { trigger: ".fad_batch_create", run: "click" },
        { trigger: "body:not(:has(.modal))" },
        { trigger: ".o_notification:contains(2 records created)" },
    ],
});

registry.category("web_tour.tours").add("fad_split_theme_panel_tour", {
    steps: () => [
        { trigger: ".fad_panel_toggle", run: "click" },
        { trigger: "[data-choice=font-roboto]", run: "click" },
        { trigger: "html[style*='Fad Roboto']" },
        { content: "Cancel puts the look back", trigger: ".fad_panel_cancel", run: "click" },
        { trigger: "html[style*='Fad Inter']:not(:has(.fad_panel))" },
        { trigger: ".fad_panel_toggle", run: "click" },
        { trigger: "[data-choice=leave_mode-ask]", run: "click" },
        { trigger: "[data-choice=chatter-below]", run: "click" },
        { trigger: ".fad_panel_save", run: "click" },
        { trigger: "body:not(:has(.fad_panel))" },

        { trigger: `${row("Fad Alpha")} td[name=name]`, run: "click" },
        { content: "Chatter below", trigger: ".o_form_view:not(.o_xxl_form_view) .o-mail-Chatter" },
        { trigger: ".fad_chatter_toggle.active", run: "click" },
        { trigger: ".o_form_view.fad_chatter_hidden" },
        { trigger: ".fad_chatter_toggle:not(.active)", run: "click" },
        { trigger: ".fad_chatter_filter button:contains(Messages)", run: "click" },
        { trigger: ".o-mail-Chatter:not(:has(.o-mail-Message))" },
        { trigger: ".fad_chatter_filter button:contains(Logs)", run: "click" },
        { trigger: ".o-mail-Chatter .o-mail-Message" },

        { content: "Undo and redo a save", trigger: ".o_field_widget[name=phone] input", run: "edit 900" },
        { trigger: ".o_form_button_save", run: "click" },
        { trigger: ".fad_undo:enabled", run: "click" },
        { trigger: ".o_field_widget[name=phone] input:value(100)" },
        { trigger: ".fad_redo:enabled", run: "click" },
        { trigger: ".o_field_widget[name=phone] input:value(900)" },

        { content: "Ask before leaving", trigger: ".o_field_widget[name=phone] input", run: "edit 555" },
        { trigger: ".breadcrumb-item a, .o_back_button", run: "click" },
        { trigger: ".fad_leave_stay", run: "click" },
        { trigger: "body:not(:has(.modal)) .o_field_widget[name=phone] input:value(555)" },
        { trigger: ".breadcrumb-item a, .o_back_button", run: "click" },
        { trigger: ".fad_leave_discard", run: "click" },
        { trigger: `${row("900")}:contains(Fad Alpha)` },
    ],
});
