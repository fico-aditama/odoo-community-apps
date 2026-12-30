import { registry } from "@web/core/registry";

const row = (name) => `.o_list_view .o_data_row:contains(${name})`;
const pane = ".fad_split_pane";

registry.category("web_tour.tours").add("fad_split_theme_tour", {
    steps: () => [
        {
            content: "The app is unfolded and its entry is marked",
            trigger: ".fad_sidebar .fad_sidebar_item.fad_current:contains(Fad Partners)",
        },
        { content: "Search of the menus", trigger: ".fad_sidebar_search", run: "click" },
        { trigger: ".o_command_palette_search input", run: "edit /Fad Countries" },
        { trigger: ".o_command_palette .o_command:contains(Fad Countries)" },
        { trigger: ".o_command_palette_search input", run: "press Escape" },
        { content: "A group folds and unfolds", trigger: ".fad_sidebar_group:contains(Fad Group)", run: "click" },
        { trigger: ".fad_sidebar_group.fad_unfolded + ul .fad_sidebar_item:contains(Fad Deep)" },
        { trigger: ".fad_sidebar_group.fad_unfolded:contains(Fad Group)", run: "click" },
        { trigger: ".fad_sidebar:not(:contains(Fad Deep))" },
        { trigger: ".fad_split_toggle:not(.active)", run: "click" },
        { trigger: ".fad_split_toggle.active" },
        { trigger: `${row("Fad Alpha")} td[name=name]`, run: "click" },
        {
            content: "The record is next to its list",
            trigger: `${pane} .o_field_widget[name=name] .o_input:value(Fad Alpha)`,
        },
        { trigger: ".o_list_view .o_data_row.fad_split_row:contains(Fad Alpha)" },
        {
            trigger: `${pane} .o_field_widget[name=phone] input`,
            run: "edit REF-A",
        },
        {
            content: "Opening another row saves the first one",
            trigger: `${row("Fad Beta")} td[name=name]`,
            run: "click",
        },
        { trigger: `${pane} .o_field_widget[name=name] .o_input:value(Fad Beta)` },
        { content: "The list shows what was saved", trigger: `${row("REF-A")}:contains(Fad Alpha)` },
        { trigger: ".o_list_view .o_data_row.fad_split_row:contains(Fad Beta)" },
        { content: "Under the list", trigger: `${pane} .fad_split_place`, run: "click" },
        { trigger: `body.fad_split_below ${pane}` },
        { trigger: `${pane} .fad_split_place`, run: "click" },
        { trigger: `body:not(.fad_split_below) ${pane}` },
        { content: "Pager of the pane", trigger: `${pane} .o_pager_next`, run: "click" },
        { trigger: ".o_list_view .o_data_row.fad_split_row:contains(Fad Gamma)" },
        {
            content: "A required field left empty keeps the record open",
            trigger: `${pane} .o_field_widget[name=name] .o_input:value(Fad Gamma)`,
            run: "clear",
        },
        { trigger: `${row("Fad Alpha")} td[name=name]`, run: "click" },
        { trigger: `${pane} .o_field_widget[name=name].o_field_invalid` },
        { trigger: ".o_list_view .o_data_row.fad_split_row:contains(Fad Gamma)" },
        { trigger: `${pane} .o_form_button_cancel`, run: "click" },
        {
            trigger: `${pane} .o_field_widget[name=name] .o_input:value(Fad Gamma)`,
        },
        { trigger: `${pane} .o_field_widget[name=phone] input`, run: "edit REF-G" },
        {
            content: "Changing menu saves too, and closes the pane",
            trigger: ".fad_sidebar_item:contains(Fad Countries)",
            run: "click",
        },
        { trigger: ".fad_sidebar_item.fad_current:contains(Fad Countries)" },
        { trigger: "body:not(.fad_split_on) .o_list_view .o_data_row:contains(Andorra)" },
        { trigger: ".fad_sidebar_item:contains(Fad Partners)", run: "click" },
        { trigger: `${row("REF-G")}:contains(Fad Gamma) td[name=name]`, run: "click" },
        { trigger: `${pane} .fad_split_close`, run: "click" },
        { trigger: `body:not(.fad_split_on) ${row("Fad Beta")} td[name=name]`, run: "click" },
        { trigger: `${pane} .fad_split_full`, run: "click" },
        {
            content: "The full page",
            trigger: ".o_action_manager .o_form_view .o_field_widget[name=name] .o_input:value(Fad Beta)",
        },
        { trigger: "body:not(.fad_split_on) .breadcrumb-item a, .o_back_button", run: "click" },
        {
            content: "Back on the list, the record is still next to it",
            trigger: `${pane} .o_field_widget[name=name] .o_input:value(Fad Beta)`,
        },
        { trigger: ".fad_split_toggle.active", run: "click" },
        { trigger: "body:not(.fad_split_on) .fad_split_toggle:not(.active)" },
        { trigger: ".fad_sidebar_toggle", run: "click" },
        { trigger: "body.fad_sidebar_collapsed .fad_sidebar:not(:has(.fad_label))" },
        { content: "Split view off: full page", trigger: `${row("Fad Beta")} td[name=name]`, run: "click" },
        { trigger: ".o_action_manager .o_form_view" },
    ],
});

registry.category("web_tour.tours").add("fad_split_theme_other_list_tour", {
    steps: () => [
        { trigger: ".fad_split_toggle:not(.active)", run: "click" },
        { trigger: ".fad_split_toggle.active" },
        { trigger: `${row("Fad Record")} .o_data_cell:contains(Fad Record)`, run: "click" },
        {
            content: "The chatter is below the form, also on a wide screen",
            trigger: `${pane} .o_form_view:not(.o_xxl_form_view) .o_form_sheet`,
        },
        { trigger: ".o_list_view .o_data_row.fad_split_row" },
        { trigger: `${pane} .fad_split_close`, run: "click" },
        { trigger: "body:not(.fad_split_on) .o_list_view" },
    ],
});
