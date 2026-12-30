import { useEffect } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { patch } from "@web/core/utils/patch";
import { FormController } from "@web/views/form/form_controller";

patch(FormController.prototype, {
    setup() {
        super.setup(...arguments);
        if (this.env.inDialog || this.env.config.actionType !== "ir.actions.act_window") {
            return;
        }
        const recent = useService("fad_recent");
        const menu = useService("menu");
        useEffect(
            (resId, name) => {
                if (resId && name) {
                    recent.addRecord({
                        resModel: this.props.resModel,
                        resId,
                        name,
                        appId: menu.getCurrentApp()?.id,
                    });
                }
            },
            () => [this.model.root?.resId, this.model.root?.data.display_name]
        );
    },
});
