// Aircraft retain their planned sites. Ground bays are authored against the prepared BR roads.
export const fleetSites={
  "oldvale": {
    "carSpots": [
      [-45.5, -81.5, -1.5707963267948966],
      [-229.5, -125.5, 0],
      [212.5, -101.5, 3.141592653589793],
      [151.5, 128.5, -1.5707963267948966],
      [121.5, 128.5, 1.5707963267948966],
      [6.5, -189.5, 1.5707963267948966],
      [119.5, 174.5, 0],
      [-137.5, -93.5, -1.5707963267948966],
      [200.5, 42.5, 3.141592653589793],
      [92.5, -179.5, -1.5707963267948966],
      [104.5, 206.5, -1.5707963267948966],
      [-1.5, -109.5, 3.141592653589793],
      [-69.5, -55.5, 3.141592653589793],
      [102.5, 132.5, 1.5707963267948966]
    ],
    "rareSpawns": {
      "plane": {
        "x": -51.5,
        "y": 21.06,
        "z": -305.5,
        "yaw": -1.5707963267948966,
        "maxHp": 620,
        "name": "VIPER FIGHTER JET"
      },
      "heli": {
        "x": 132.5,
        "y": 23.06,
        "z": 310.5,
        "yaw": 0,
        "maxHp": 560,
        "name": "HAWK-9 HELICOPTER"
      },
      "tank": {
        "x": 41.5,
        "y": 28.05,
        "z": -181.5,
        "yaw": -1.5707963267948966,
        "maxHp": 1150,
        "name": "M1X TITAN HEAVY TANK"
      }
    }
  },
  "cheminecraft": {
    // One bay per pocket; headings face the validated departure lane.
    "carSpots": [
      [-134.5, 44.5, -Math.PI/2],  // West Boulevard
      [52.5, -16.5, -Math.PI/2],   // Quartz Towers
      [-160.5, -109.5, 0],        // Turbine Hall drive
      [139.5, 20.5, -Math.PI/2],  // East Campus
      [-24.5, -75.5, -Math.PI/2], // North Parkway
      [-186.5, -49.5, 0],         // Northwest green
      [-37.5, -16.5, -Math.PI/2], // Meridian Plaza
      [132.5, -116.5, 0],         // Signal House drive
      [8.5, 38.5, Math.PI],       // Civic green
      [11.5, 92.5, -Math.PI/2],   // South commons
      [6.5, -103.5, Math.PI/2],   // Relay Station apron
      [155.5, 105.5, -Math.PI/2], // Glass Quarter, keeps the existing Quay preload bay
      [237.5, 102.5, Math.PI/2],  // East Quay
      [-149.5, 102.5, -Math.PI/2] // Freight precinct
    ],
    "rareSpawns": {
      "plane": {
        "x": -107.5,
        "y": 21.06,
        "z": 92.5,
        "yaw": 0,
        "maxHp": 620,
        "name": "VIPER FIGHTER JET"
      },
      "heli": {
        "x": 82.5,
        "y": 20.06,
        "z": -127.5,
        "yaw": 1.5707963267948966,
        "maxHp": 560,
        "name": "HAWK-9 HELICOPTER"
      },
      "tank": {
        // Separate south depot, clear of the civilian bays.
        "x": -62.5,
        "y": 20.05,
        "z": 123.5,
        "yaw": 0,
        "maxHp": 1150,
        "name": "M1X TITAN HEAVY TANK"
      }
    }
  }
};
