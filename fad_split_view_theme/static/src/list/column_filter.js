import { Component, onWillRender, useRef, useState } from "@odoo/owl";
import { Domain } from "@web/core/domain";
import { CheckboxItem } from "@web/core/dropdown/checkbox_item";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { useDropdownState } from "@web/core/dropdown/dropdown_hooks";
import {
    deserializeDate,
    formatDate,
    serializeDate,
    serializeDateTime,
} from "@web/core/l10n/dates";
import { _t } from "@web/core/l10n/translation";
import { parseFloat } from "@web/views/fields/parsers";

const { DateTime } = luxon;
const TEXT = ["char", "text", "html", "many2one", "many2many", "one2many", "reference"];
const NUMBERS = ["integer", "float", "monetary"];
const DATES = ["date", "datetime"];
const NUMBER_FILTER = /^(>=|<=|>|<|=)?\s*(.+?)(?:\s*\.\.\s*(.+))?$/;

const PERIODS = {
    today: { label: _t("Today"), range: (now) => [now, now] },
    yesterday: {
        label: _t("Yesterday"),
        range: (now) => [now.minus({ days: 1 }), now.minus({ days: 1 })],
    },
    week: { label: _t("This week"), range: (now) => [now.startOf("week"), now.endOf("week")] },
    month: { label: _t("This month"), range: (now) => [now.startOf("month"), now.endOf("month")] },
    last_month: {
        label: _t("Last month"),
        range: (now) => {
            const day = now.minus({ months: 1 });
            return [day.startOf("month"), day.endOf("month")];
        },
    },
    year: { label: _t("This year"), range: (now) => [now.startOf("year"), now.endOf("year")] },
};

/** The filter of a column is a filter of the search, so it is shown and removed there too. */
export function getColumnFilter(searchModel, name) {
    for (const { searchItemId } of searchModel.query) {
        const item = searchModel.searchItems[searchItemId];
        if (item.fadColumn === name) {
            return item.fadValue;
        }
    }
}

export function setColumnFilter(searchModel, name, filter) {
    const old = Object.values(searchModel.searchItems).filter((item) => item.fadColumn === name);
    const oldIds = old.map((item) => item.id);
    searchModel.query = searchModel.query.filter((elem) => !oldIds.includes(elem.searchItemId));
    for (const id of oldIds) {
        delete searchModel.searchItems[id];
    }
    if (filter) {
        searchModel.createNewFilters([
            {
                description: filter.description,
                domain: new Domain(filter.domain).toString(),
                invisible: "True",
                fadColumn: name,
                fadValue: filter.value,
            },
        ]);
    } else if (oldIds.length) {
        searchModel._notify();
    }
}

export class FadColumnFilter extends Component {
    static template = "fad_split_view_theme.ColumnFilter";
    static components = { Dropdown, DropdownItem, CheckboxItem };
    static props = { name: String, label: String, field: Object };

    setup() {
        this.inputRef = useRef("input");
        this.state = useState({ text: "", isInvalid: false });
        this.dropdown = useDropdownState();
        this.periods = Object.entries(PERIODS).map(([id, { label }]) => ({ id, label }));
        onWillRender(() => {
            this.value = getColumnFilter(this.env.searchModel, this.props.name);
        });
    }

    get kind() {
        const { type, searchable } = this.props.field;
        if (searchable === false) {
            return "none";
        }
        if (TEXT.includes(type)) {
            return "text";
        }
        if (NUMBERS.includes(type)) {
            return "number";
        }
        if (DATES.includes(type)) {
            return "date";
        }
        return ["selection", "boolean"].includes(type) ? "choice" : "none";
    }

    get choices() {
        const { type, selection } = this.props.field;
        return type === "boolean"
            ? [
                  [true, _t("Yes")],
                  [false, _t("No")],
              ]
            : selection;
    }

    get chips() {
        return this.kind === "text" ? this.value || [] : [];
    }

    get summary() {
        if (!this.value) {
            return _t("All");
        }
        return this.kind === "choice"
            ? this.choices.filter(([key]) => this.value.includes(key)).map(([, label]) => label).join(", ")
            : this.value.label;
    }

    apply(domain, value, text) {
        setColumnFilter(
            this.env.searchModel,
            this.props.name,
            domain && { domain, value, description: `${this.props.label}: ${text}` }
        );
    }

    // Text: several words are alternatives.

    setWords(words) {
        const domain = Domain.or(words.map((word) => [[this.props.name, "ilike", word]]));
        this.apply(words.length && domain, words, words.join(", "));
    }

    onKeydown(ev) {
        ev.stopPropagation(); // the arrows and Enter of the list
        if (ev.key === "Enter" || (ev.key === "," && this.kind === "text")) {
            ev.preventDefault();
            this.commit();
        } else if (ev.key === "Backspace" && !this.state.text && this.chips.length) {
            this.setWords(this.chips.slice(0, -1));
        } else if (ev.key === "Escape") {
            this.state.text = "";
            this.state.isInvalid = false;
        }
    }

    commit() {
        const text = this.state.text.trim();
        if (this.kind === "number") {
            return this.commitNumber(text);
        }
        this.state.text = "";
        if (text && !this.chips.includes(text)) {
            this.setWords([...this.chips, text]);
        }
    }

    removeWord(word) {
        this.setWords(this.chips.filter((chip) => chip !== word));
    }

    // Number: 50, >1000, <= 20, 100..200

    commitNumber(text) {
        this.state.isInvalid = false;
        if (!text) {
            return this.value && this.apply(null);
        }
        const { name } = this.props;
        const [, operator, first, last] = text.match(NUMBER_FILTER);
        let domain;
        try {
            const from = parseFloat(first);
            if (last !== undefined) {
                domain = [
                    [name, ">=", from],
                    [name, "<=", parseFloat(last)],
                ];
            } else if (operator && operator !== "=") {
                domain = [[name, operator, from]];
            } else {
                domain = [
                    [name, ">", from - 0.005],
                    [name, "<", from + 0.005],
                ];
            }
        } catch {
            this.state.isInvalid = true;
            return;
        }
        this.state.text = "";
        this.apply(domain, { label: text }, text);
    }

    // Dates

    setRange(from, to, label) {
        const { name, field } = this.props;
        const isTime = field.type === "datetime";
        const domain = [];
        if (from) {
            domain.push([
                name,
                ">=",
                isTime ? serializeDateTime(from.startOf("day")) : serializeDate(from),
            ]);
        }
        if (to) {
            domain.push([
                name,
                "<=",
                isTime ? serializeDateTime(to.endOf("day")) : serializeDate(to),
            ]);
        }
        const value = {
            label,
            from: from ? serializeDate(from) : "",
            to: to ? serializeDate(to) : "",
        };
        this.apply(domain.length && domain, value, label);
    }

    setPeriod(id) {
        const [from, to] = PERIODS[id].range(DateTime.local());
        this.setRange(from, to, String(PERIODS[id].label));
    }

    onDateChange(side, ev) {
        const range = { from: this.value?.from, to: this.value?.to, [side]: ev.target.value };
        const from = range.from && deserializeDate(range.from);
        const to = range.to && deserializeDate(range.to);
        const label = [from ? formatDate(from) : "…", to ? formatDate(to) : "…"].join(" – ");
        this.setRange(from, to, label);
    }

    // Selection and yes/no

    toggleChoice(key) {
        const current = this.value || [];
        const keys = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
        const labels = this.choices.filter(([k]) => keys.includes(k)).map(([, label]) => label);
        this.apply(
            keys.length && [[this.props.name, "in", keys]],
            keys,
            labels.join(", ")
        );
    }

    clear() {
        this.state.text = "";
        this.apply(null);
    }
}
