/* Derived geometry only. Original private package remains in Drive. */
export const layout = {
  "version": "DP06-Scene-Contract-V01",
  "status": "PROPOSED_GREYBOX_NOT_FINAL_ART",
  "basis": "bd8d4688a7698b4bca3f2c92b7fdae4b3d8d99eb",
  "coordinate_space": {
    "width": 1280,
    "height": 720,
    "origin": "upper-left",
    "units": "percent of logical scene, not world map or canon distances",
    "station_placeholder_size_px": [
      76,
      64
    ],
    "actor_ground_contact_ellipse_px": [
      62,
      22
    ]
  },
  "nova": {
    "background": "SYL-CIU-01_Ciudadela_Central.webp",
    "source_sha256": "0be7447985a87a768aa40afd1b681356bba3ee5b95e3ce2baec9bc6b5dcb4940",
    "actor_spawn": [
      12,
      85
    ],
    "actor_height_pct_scene": [
      18,
      21
    ],
    "stations": [
      {
        "id": "stabilize_core",
        "name": "Núcleo",
        "base": [
          22,
          65
        ],
        "approach": [
          22,
          74
        ]
      },
      {
        "id": "channel_a",
        "name": "Canal A",
        "base": [
          43,
          52
        ],
        "approach": [
          36,
          61
        ]
      },
      {
        "id": "channel_b",
        "name": "Canal B",
        "base": [
          49,
          74
        ],
        "approach": [
          58,
          78
        ]
      },
      {
        "id": "calibrate_emitter",
        "name": "Emisor",
        "base": [
          78,
          65
        ],
        "approach": [
          78,
          74
        ]
      }
    ],
    "walk_lane": [
      [
        12,
        85
      ],
      [
        22,
        85
      ],
      [
        36,
        85
      ],
      [
        58,
        85
      ],
      [
        78,
        85
      ],
      [
        88,
        85
      ]
    ],
    "branch_paths": [
      [
        [
          22,
          85
        ],
        [
          22,
          74
        ]
      ],
      [
        [
          36,
          85
        ],
        [
          36,
          61
        ]
      ],
      [
        [
          58,
          85
        ],
        [
          58,
          78
        ]
      ],
      [
        [
          78,
          85
        ],
        [
          78,
          74
        ]
      ]
    ],
    "transfer_mapping": "N3 uses separate layout with source/filter/sensor/terminal, do not reuse visible N2 routes as solution hints.",
    "walkable_polygon": [
      [
        4,
        91
      ],
      [
        4,
        72
      ],
      [
        15,
        49
      ],
      [
        89,
        49
      ],
      [
        96,
        74
      ],
      [
        96,
        92
      ],
      [
        82,
        96
      ],
      [
        15,
        96
      ]
    ]
  },
  "max": {
    "background": "SYL-LLA-01_Campo_Ensayos.webp",
    "source_sha256": "a3814a1fb874e269fe5e7aac7d8096392d767274e42b3ec109ab9156a4cf2ce5",
    "actor_spawn": [
      12,
      82
    ],
    "actor_height_pct_scene": [
      18,
      21
    ],
    "stations": [
      {
        "id": "slotA",
        "name": "Sello A",
        "base": [
          25,
          62
        ],
        "approach": [
          25,
          71
        ]
      },
      {
        "id": "slotB",
        "name": "Sello B",
        "base": [
          50,
          62
        ],
        "approach": [
          50,
          71
        ]
      },
      {
        "id": "slotC",
        "name": "Sello C",
        "base": [
          75,
          62
        ],
        "approach": [
          75,
          71
        ]
      }
    ],
    "station_binding": "layout slots only; bind to actual diagnosticSeals sealId and label, never hardcode answers or ids",
    "walk_lane": [
      [
        12,
        82
      ],
      [
        25,
        82
      ],
      [
        50,
        82
      ],
      [
        75,
        82
      ],
      [
        88,
        82
      ]
    ],
    "branch_paths": [
      [
        [
          25,
          82
        ],
        [
          25,
          71
        ]
      ],
      [
        [
          50,
          82
        ],
        [
          50,
          71
        ]
      ],
      [
        [
          75,
          82
        ],
        [
          75,
          71
        ]
      ]
    ],
    "walkable_polygon": [
      [
        4,
        90
      ],
      [
        4,
        73
      ],
      [
        14,
        53
      ],
      [
        88,
        53
      ],
      [
        96,
        73
      ],
      [
        96,
        91
      ],
      [
        86,
        96
      ],
      [
        13,
        96
      ]
    ]
  },
  "sourceZipSha256": "6521447f191abdad2ed0ddf6d7f9c0e01aaeadba8026a18432560e9ea0514d99"
};
