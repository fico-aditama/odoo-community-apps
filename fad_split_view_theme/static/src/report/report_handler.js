import { Component } from "@odoo/owl";
import { Dialog } from "@web/core/dialog/dialog";
import { _t } from "@web/core/l10n/translation";
import { rpc } from "@web/core/network/rpc";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { getReportUrl } from "@web/webclient/actions/reports/utils";

class FadReportDialog extends Component {
    static template = "fad_split_view_theme.ReportDialog";
    static components = { Dialog };
    static props = { close: Function, title: String, url: String };
}

function print(url) {
    return new Promise((resolve) => {
        document.querySelector(".fad_print_frame")?.remove();
        const frame = document.createElement("iframe");
        frame.className = "fad_print_frame d-none";
        frame.addEventListener("load", () => {
            frame.contentWindow.focus();
            frame.contentWindow.print();
            resolve();
        });
        frame.src = url;
        document.body.append(frame);
    });
}

/** Shows or prints the PDF when the user prefers it to a download. */
async function handleReport(action, options, env) {
    const { settings } = env.services.fad_split_view_theme;
    if (action.report_type !== "qweb-pdf" || settings.pdf_mode === "download") {
        return false;
    }
    const status = await rpc("/report/check_wkhtmltopdf");
    if (!["ok", "upgrade"].includes(status)) {
        return false; // Odoo explains what is missing.
    }
    const url = getReportUrl(action, "pdf", { ...user.context, ...action.context });
    if (settings.pdf_mode === "print") {
        env.services.ui.block();
        try {
            await print(url);
        } finally {
            env.services.ui.unblock();
        }
    } else {
        env.services.dialog.add(FadReportDialog, {
            url,
            title: action.display_name || action.name || _t("Report"),
        });
    }
    return true;
}

registry
    .category("ir.actions.report handlers")
    .add("fad_split_view_theme.report", handleReport, { sequence: 100 });
