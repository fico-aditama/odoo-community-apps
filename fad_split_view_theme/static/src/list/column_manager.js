import { Component, useRef } from "@odoo/owl";
import { CheckBox } from "@web/core/checkbox/checkbox";
import { useSortable } from "@web/core/utils/sortable_owl";

/** Content of the columns button: order, optional columns, frozen column, row numbers. */
export class FadColumnManager extends Component {
    static template = "fad_split_view_theme.ColumnManager";
    static components = { CheckBox };
    static props = { renderer: Object };

    setup() {
        this.listRef = useRef("list");
        useSortable({
            ref: this.listRef,
            elements: ".fad_column",
            handle: ".fad_column_handle",
            cursor: "grabbing",
            onDrop: ({ element, previous }) => {
                const names = this.columns.map((column) => column.name);
                const [moved] = names.splice(names.indexOf(element.dataset.name), 1);
                names.splice(previous ? names.indexOf(previous.dataset.name) + 1 : 0, 0, moved);
                this.save({ order: names });
            },
        });
    }

    get options() {
        return this.props.renderer.fadOptions;
    }

    get columns() {
        const { renderer } = this.props;
        const seen = new Set();
        return renderer
            .fadSort(renderer.allColumns)
            .filter((column) => {
                const isListed =
                    column.type === "field" &&
                    column.widget !== "handle" &&
                    column.label &&
                    !seen.has(column.name) &&
                    !renderer.evalColumnInvisible(column.column_invisible);
                seen.add(column.name);
                return isListed;
            })
            .map((column) => ({
                name: column.name,
                label: column.label,
                isOptional: Boolean(column.optional),
                isShown: !column.optional || renderer.optionalActiveFields[column.name],
            }));
    }

    async toggle(column) {
        if (column.isOptional) {
            await this.props.renderer.toggleOptionalField(column.name);
            this.render();
        }
    }

    save(values) {
        this.props.renderer.fadSaveOptions(values);
        this.render();
    }
}
