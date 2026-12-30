import pytz

from odoo import _, api, models


class IrFieldsConverter(models.AbstractModel):
    _inherit = "ir.fields.converter"

    @api.model
    def _input_tz(self):
        """The dialog sends its times in UTC already: do not shift them again."""
        return pytz.utc if self.env.context.get("fad_split_theme_utc") else super()._input_tz()


class FadThemeBatch(models.AbstractModel):
    _name = "fad.split.theme.batch"
    _description = "Create several records together"

    @api.model
    def get_missing(self, res_model):
        """Required fields that Odoo cannot fill by itself."""
        Model = self.env[res_model]
        Model.check_access("create")
        names = [
            name for name, field in Model._fields.items()
            if field.required and not field.compute and not field.related and name not in models.MAGIC_COLUMNS
        ]
        defaults = Model.default_get(names)
        return [name for name in names if defaults.get(name) in (None, False, "")]

    @api.model
    def create_many(self, res_model, lines):
        """Import the lines, with the rights of the user. All of them, or none.

        An empty cell is left out of the import: written as empty, it would replace the
        default or the computed value. So the lines with the same cells go together.
        A name that fits several records is refused: the import would take the first one.
        """
        Model = self.env[res_model].with_context(fad_split_theme_utc=True)
        groups = {}
        for index, line in enumerate(lines):
            groups.setdefault(tuple(name for name, text in line.items() if text != ""), []).append(index)
        count, errors = 0, []
        savepoint = self.env.cr.savepoint(flush=True)
        try:
            for names, indexes in groups.items():
                result = Model.load(list(names), [[lines[index][name] for name in names] for index in indexes])
                count += len(result["ids"] or [])
                for message in result["messages"]:
                    first = message.get("rows", {}).get("from")
                    text = message["message"]
                    if message["type"] == "warning":
                        text = _("%s. Type something that only one of them has, such as its full name or its reference.", text)
                    errors.append({
                        "message": text,
                        "line": indexes[first] if first is not None and first < len(indexes) else None,
                    })
            if errors:
                self.env.clear()
                savepoint.rollback()
        except BaseException:
            self.env.clear()
            savepoint.rollback()
            raise
        finally:
            savepoint.close(rollback=False)
        return {"count": 0 if errors else count, "errors": errors}
