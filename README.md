# Vantis Vacuum Card

Animated universal vacuum card for Home Assistant, with an original unbranded SVG robot.

## Installation
Add `andreidima11/vantis-vacuum-card` to HACS custom repositories as Dashboard. Alternatively copy `vantis-vacuum-card.js` to `/config/www/` and register `/local/vantis-vacuum-card.js` as a JavaScript module dashboard resource.

```yaml
type: custom:vantis-vacuum-card
entity: vacuum.your_robot
# name: My robot
# battery_entity: sensor.robot_battery
# area_entity: sensor.robot_cleaned_area
# duration_entity: sensor.robot_cleaning_time
# mop_mode_entity: select.robot_mop_mode
# water_level_entity: select.robot_water_level
# cleaning_mode_entity: select.robot_cleaning_mode
```

Prototype: state-based animations, supported start/pause/stop/dock and fan speed controls. Not yet tested on a live Home Assistant instance. Map, room selection and localization are planned. The visual card editor allows selecting the vacuum, battery, area and duration sensors, and optional cleaning mode, mop mode and water level select entities. The gear button opens supported cleaning settings and Stop. Re-download the latest main branch in HACS to update. Sensor values depend on the integration.
