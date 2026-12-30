import { Component, onWillStart, useState } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";
import { CheckBox } from "@web/core/checkbox/checkbox";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { parseDate, parseDateTime, serializeDate, serializeDateTime } from "@web/core/l10n/dates";
import { _t } from "@web/core/l10n/translation";
import { useService } from "@web/core/utils/hooks";
import { evaluateBooleanExpr } from "@web/core/py_js/py";
import { parseFloat, parseInteger } from "@web/views/fields/parsers";

const TYPES = [
    "char", "text", "html", "integer", "float", "monetary", "date", "datetime",
    "selection", "boolean", "many2one",
];
const FIRST_LINES = 5;
const MAX_COLUMNS = 8;

/** A table to type or paste several records, created together or not at all. */
export class FadBatchDialog extends Component {
    static template = "fad_split_view_theme.BatchDialog";
    static components = { Dialog, Dropdown, CheckBox };
    static props = {
        close: Function,
        resModel: String,
        title: String,
        fields: Object,
        columns: Array,
        context: Object,
        onCreated: Function,
    };

    setup() {
        this.orm = useService("orm");
        this.notification = useService("notification");
        this.nextId = 1;
        this.candidates = Object.values(this.props.fields)
            .filter(
                (field) => TYPES.includes(field.type) && !field.readonly && field.name !== "id"
            )
            .sort((a, b) => a.string.localeCompare(b.string));
        this.state = useState({ columns: [], lines: [], errors: [], isSaving: false });
        onWillStart(async () => {
            const names = this.candidates.map((field) => field.name);
            this.missing = (
                await this.orm.call("fad.split.theme.batch", "get_missing", [this.props.resModel], {
                    context: this.props.context,
                })
            ).filter((name) => names.includes(name));
            const shown = this.props.columns.filter((name) => names.includes(name));
            this.state.columns = [...new Set([...this.missing, ...shown])].slice(
                0,
                Math.max(MAX_COLUMNS, this.missing.length)
            );
            this.addLines(FIRST_LINES);
        });
    }

    get columns() {
        return this.state.columns.map((name) => this.props.fields[name]);
    }

    get filledLines() {
        return this.state.lines.filter((line) =>
            this.state.columns.some((name) => `${line.values[name] ?? ""}`.trim())
        );
    }

    get createLabel() {
        return _t("Create %s records", this.filledLines.length);
    }

    addLines(count) {
        for (let i = 0; i < count; i++) {
            this.state.lines.push({ id: this.nextId++, values: {} });
        }
    }

    removeLine(line) {
        this.state.lines = this.state.lines.filter((other) => other.id !== line.id);
        this.state.errors = [];
    }

    toggleColumn(name) {
        const { columns } = this.state;
        this.state.columns = columns.includes(name)
            ? columns.filter((other) => other !== name)
            : [...columns, name];
    }

    /** Cells copied from a spreadsheet: tabs between the columns, a line per record. */
    onPaste(ev, lineIndex, columnIndex) {
        const text = ev.clipboardData.getData("text/plain").replace(/\r/g, "").replace(/\n$/, "");
        if (!/[\t\n]/.test(text)) {
            return;
        }
        ev.preventDefault();
        const rows = text.split("\n").map((row) => row.split("\t"));
        this.addLines(Math.max(0, lineIndex + rows.length - this.state.lines.length));
        rows.forEach((cells, i) => {
            const { values } = this.state.lines[lineIndex + i];
            cells.forEach((cell, j) => {
                const name = this.state.columns[columnIndex + j];
                if (name) {
                    values[name] = cell.trim();
                }
            });
        });
    }

    /** Text of a cell to what the import of Odoo reads. */
    toImport({ name, type, string }, text) {
        text = `${text ?? ""}`.trim();
        if (!text) {
            return "";
        }
        try {
            if (type === "date") {
                return serializeDate(parseDate(text));
            }
            if (type === "datetime") {
                return serializeDateTime(parseDateTime(text));
            }
            if (type === "integer") {
                return `${parseInteger(text)}`;
            }
            if (type === "float" || type === "monetary") {
                return `${parseFloat(text)}`;
            }
        } catch {
            throw new Error(_t("%(value)s is not valid for %(field)s", { value: text, field: string }));
        }
        return text;
    }

    isInvalid(line) {
        return this.state.errors.some((error) => error.lineId === line.id);
    }

    async create() {
        const lines = this.filledLines;
        const errors = [];
        const rows = lines.map((line) => {
            const row = {};
            for (const field of this.columns) {
                try {
                    row[field.name] = this.toImport(field, line.values[field.name]);
                } catch (error) {
                    errors.push({ lineId: line.id, message: error.message });
                }
            }
            return row;
        });
        this.state.errors = errors;
        if (errors.length || !lines.length) {
            return;
        }
        this.state.isSaving = true;
        try {
            const { count, errors } = await this.orm.call(
                "fad.split.theme.batch",
                "create_many",
                [this.props.resModel, rows],
                { context: this.props.context }
            );
            if (count) {
                this.notification.add(_t("%s records created", count), { type: "success" });
                this.props.close();
                await this.props.onCreated();
            } else {
                this.state.errors = errors.map(({ message, line }) => ({
                    message,
                    lineId: lines[line]?.id,
                }));
            }
        } finally {
            this.state.isSaving = false;
        }
    }

    getLineNumber(lineId) {
        return this.state.lines.findIndex((line) => line.id === lineId) + 1;
    }
}

export class FadBatchButton extends Component {
    static template = "fad_split_view_theme.BatchButton";
    static props = {};

    setup() {
        this.dialog = useService("dialog");
    }

    open() {
        const list = this.env.fadList;
        const { archInfo, resModel, fields, context } = list.props;
        const columns = archInfo.columns
            .filter(
                (column) =>
                    column.type === "field" &&
                    !evaluateBooleanExpr(column.column_invisible || "False", context) &&
                    (!column.optional || list.optionalActiveFields[column.name])
            )
            .map((column) => column.name);
        this.dialog.add(FadBatchDialog, {
            resModel,
            fields,
            columns,
            context,
            title: _t("Create several records: %s", this.env.config.getDisplayName()),
            onCreated: () => list.model.load(),
        });
    }
}
