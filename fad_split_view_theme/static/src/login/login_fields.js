import { Component } from "@odoo/owl";
import { _t } from "@web/core/l10n/translation";
import { registry } from "@web/core/registry";
import { imageUrl } from "@web/core/utils/urls";
import { standardFieldProps } from "@web/views/fields/standard_field_props";
import { standardWidgetProps } from "@web/views/widgets/standard_widget_props";
import { useThemeSettings } from "../theme/theme_service";

class FadLoginLayoutField extends Component {
    static template = "fad_split_view_theme.LoginLayoutField";
    static props = { ...standardFieldProps };

    get value() {
        return this.props.record.data[this.props.name];
    }

    get choices() {
        return this.props.record.fields[this.props.name].selection;
    }

    choose(value) {
        this.props.record.update({ [this.props.name]: value });
    }
}

registry.category("fields").add("fad_login_layout", {
    component: FadLoginLayoutField,
    supportedTypes: ["selection"],
});

class FadColorField extends Component {
    static template = "fad_split_view_theme.ColorField";
    static props = { ...standardFieldProps };

    get value() {
        return this.props.record.data[this.props.name];
    }

    onChange(ev) {
        const value = ev.target.value.trim();
        if (/^#[0-9a-f]{6}$/i.test(value)) {
            this.props.record.update({ [this.props.name]: value });
        } else {
            ev.target.value = this.value;
        }
    }
}

registry.category("fields").add("fad_color", {
    component: FadColorField,
    supportedTypes: ["char"],
});

/** The login page as the form describes it, before saving. */
class FadLoginPreview extends Component {
    static template = "fad_split_view_theme.LoginPreview";
    static props = { ...standardWidgetProps };

    setup() {
        this.settings = useThemeSettings();
        this.previewLabel = _t("Preview");
    }

    get data() {
        return this.props.record.data;
    }

    getPicture(name) {
        const value = this.data[name];
        if (!value) {
            return "";
        }
        // A size: the saved picture. Else the picture just chosen.
        if (/^\d+(\.\d+)? \w+$/.test(value)) {
            const { resModel, resId } = this.props.record;
            return imageUrl(resModel, resId, name, { unique: this.data.write_date });
        }
        return `data:image/*;base64,${value}`;
    }

    get logo() {
        return this.getPicture("logo") || "/web/binary/company_logo";
    }

    get style() {
        const color = this.data.card_color;
        const [red, green, blue] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
        const isDark = red * 0.299 + green * 0.587 + blue * 0.114 < 140;
        const picture = this.getPicture("background_image");
        return [
            `--fad-login-brand: ${this.settings.brand_color}`,
            `--fad-login-card: rgba(${red}, ${green}, ${blue}, ${this.data.glass ? 0.55 : 1})`,
            `--fad-login-text: ${isDark ? "#ffffff" : "#1f2426"}`,
            ...(picture ? [`--fad-login-picture: url("${picture}")`] : []),
        ].join("; ");
    }
}

registry.category("view_widgets").add("fad_login_preview", {
    component: FadLoginPreview,
    fieldDependencies: [{ name: "write_date", type: "datetime" }],
});
