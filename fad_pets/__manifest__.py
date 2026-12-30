{
    "name": "Desk Pets",
    "version": "19.0.1.0.0",
    "category": "Productivity",
    "summary": "A cat or a dog that walks along the bottom of the screen while you work",
    "author": "FAD",
    "website": "https://github.com/fico-aditama/odoo-community-apps",
    "license": "LGPL-3",
    "depends": ["web"],
    "assets": {
        "web.assets_backend": [
            "fad_pets/static/src/**/*",
        ],
        "web.assets_tests": [
            "fad_pets/static/tests/tours/**/*",
        ],
    },
    "images": ["static/description/cover.png"],
    "installable": True,
}
