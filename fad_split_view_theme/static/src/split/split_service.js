import { markRaw, reactive } from "@odoo/owl";
import { browser } from "@web/core/browser/browser";
import { registry } from "@web/core/registry";
import { CallbackRecorder } from "@web/search/action_hook";

const STORAGE_KEY = "fad_split_view_theme.split_enabled";
const PLACE_KEY = "fad_split_view_theme.split_place";

/**
 * Holds the record shown next to a list. A list controller owns the pane: it opens
 * it, is reloaded when the record is saved, and closes it when it goes away.
 */
export const splitService = {
    start() {
        let nextId = 1;
        let isLeaving = false;

        const state = reactive({
            enabled: browser.localStorage.getItem(STORAGE_KEY) === "1",
            // Beside the list, or under it.
            place: browser.localStorage.getItem(PLACE_KEY) === "below" ? "below" : "beside",
            current: null,
            activeResId: false,
        });

        /** Saves the pending changes. Returns false when the record must stay open. */
        async function leave(options = {}) {
            if (!state.current) {
                return true;
            }
            const results = await Promise.all(
                state.current.beforeLeave.callbacks.map((callback) => callback(options))
            );
            return !results.includes(false);
        }

        function reload() {
            const list = state.current?.owner.model;
            if (list && !isLeaving && !list.root.editedRecord && !list.root.selection.length) {
                return list.load();
            }
        }

        function drop() {
            state.current = null;
            state.activeResId = false;
        }

        return {
            state,
            leave,
            reload,
            async open(owner, params) {
                if (state.current?.owner === owner && state.activeResId === params.resId) {
                    return;
                }
                if (!(await leave())) {
                    return;
                }
                // Raw: the owner is compared by identity.
                state.current = markRaw({
                    id: nextId++,
                    owner,
                    params,
                    beforeLeave: new CallbackRecorder(),
                });
                state.activeResId = params.resId;
            },
            async close() {
                if (await leave()) {
                    drop();
                    return true;
                }
                return false;
            },
            /** The record is gone (deleted, or not readable): nothing left to save. */
            async discard() {
                const owner = state.current?.owner;
                drop();
                await owner?.model.load();
            },
            async leaveList(owner, options) {
                if (state.current?.owner !== owner) {
                    return true;
                }
                isLeaving = true;
                try {
                    return await leave(options);
                } finally {
                    isLeaving = false;
                }
            },
            release(owner) {
                if (state.current?.owner === owner) {
                    drop();
                }
            },
            togglePlace() {
                state.place = state.place === "below" ? "beside" : "below";
                browser.localStorage.setItem(PLACE_KEY, state.place);
            },
            async toggle() {
                if (state.enabled && !(await this.close())) {
                    return;
                }
                state.enabled = !state.enabled;
                browser.localStorage.setItem(STORAGE_KEY, state.enabled ? "1" : "0");
            },
        };
    },
};

registry.category("services").add("fad_split", splitService);
