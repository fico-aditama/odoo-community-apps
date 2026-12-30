import { reactive, useState } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { Chatter } from "@mail/chatter/web_portal/chatter";
import { Thread } from "@mail/core/common/thread";

// Shared by the chatter, which shows the buttons, and its thread.
const filter = reactive({ mode: "all" });

patch(Chatter.prototype, {
    setup() {
        super.setup(...arguments);
        this.fadFilter = useState(filter);
    },
});

patch(Thread.prototype, {
    setup() {
        super.setup(...arguments);
        this.fadFilter = useState(filter);
    },

    get orderedMessages() {
        const messages = super.orderedMessages;
        if (!this.env.inChatter || this.fadFilter.mode === "all") {
            return messages;
        }
        const wantsMessages = this.fadFilter.mode === "messages";
        return messages.filter((message) => Boolean(message.isDiscussion) === wantsMessages);
    },
});
