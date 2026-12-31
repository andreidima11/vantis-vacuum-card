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
```

Prototype: state-based animations, supported start/pause/stop/dock and fan speed controls. Not yet tested on a live Home Assistant instance. Map, room selection, visual editor and localization are planned. Sensor values depend on the integration.
