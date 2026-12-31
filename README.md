# Vantis Vacuum Card

![Version](https://img.shields.io/badge/version-0.5.0-blue) ![HACS](https://img.shields.io/badge/HACS-Custom-orange)

Control one or more robot vacuums from a single Home Assistant dashboard card. Swipe between robots, check cleaning progress or open the map without leaving the dashboard.

![Vantis Vacuum Card — illustrative preview](assets/preview.svg)

*Illustrative preview; actual values and controls depend on your integration.*

## Installation

In HACS, open Custom repositories, add `https://github.com/andreidima11/vantis-vacuum-card` as Dashboard, then download the card. Alternatively, copy the JavaScript file into `/config/www/` and register it as a module resource.

## Configuration

Use the visual editor or YAML:

```yaml
type: custom:vantis-vacuum-card
entity: vacuum.roborock
name: Robot
show_title: true
theme: vantis
size: medium
# child_lock_entity: switch.robot_child_lock
# voice_volume_entity: number.robot_voice_volume
# last_clean_entity: sensor.robot_last_clean_end
map_entity: image.roborock_map
battery_entity: sensor.robot_battery
area_entity: sensor.robot_cleaned_area
duration_entity: sensor.robot_cleaning_time
progress_entity: sensor.robot_cleaning_progress
mop_mode_entity: select.robot_mop_mode
water_level_entity: select.robot_water_level
cleaning_mode_entity: select.robot_cleaning_mode
area_label: Area
duration_label: Duration
fan_speed_label: Suction
```

Optional label keys: `battery_label`, `map_label`, `robot_label`, `mop_mode_label`, `water_level_label`, `cleaning_mode_label`. English and Romanian card labels follow the Home Assistant language; other languages fall back to English. Integration-specific options may retain their original names.

## Multiple vacuums

In the visual editor, use **Add vacuum** to select another robot. Tap its name in the editor to configure its sensors, map, controls and labels. Size, theme and title visibility apply to the whole card. Removing a vacuum from the card leaves the device in Home Assistant.

The original `entity` stays first. Add the other robots under `vacuums`. Each entry accepts the same entity and label settings. A single vacuum needs no list.

```yaml
type: custom:vantis-vacuum-card
entity: vacuum.downstairs
name: Downstairs
progress_entity: sensor.downstairs_cleaning_progress
last_clean_entity: sensor.downstairs_last_clean_end
vacuums:
  - entity: vacuum.upstairs
    name: Upstairs
    progress_entity: sensor.upstairs_cleaning_progress
    last_clean_entity: sensor.upstairs_last_clean_end
  - entity: vacuum.office
    name: Office
```

On the dashboard, swipe left or right across the robot or map, or tap a name below the card. The highlighted name identifies the target for commands. Switching vacuums closes settings and returns to the robot view. Selection stays local to the card and resets to the first vacuum on page reload.

## Progress and cleaning history

Set **Progress** (`progress_entity`) to a percentage from 0 to 100. You can use a `sensor`, `number` or `input_number`. A unique matching percentage sensor on the same device is picked up automatically. Use `progress_label` to rename the bar. Missing, invalid and out-of-range readings hide it.

At rest the card hides area, duration, fan speed and progress. It shows the last clean time if available. In every other state the last clean time is hidden.

## Layout

Choose **Small**, **Medium** or **Large** in the visual editor. In YAML use `size: small`, `size: medium` (default) or `size: large`. The dashboard sets the column width. The size setting scales the scene, spacing, controls and type within that column. Leave the dashboard row height on automatic to allow the card to shrink.

The robot view folds down when the vacuum is idle, docked, stopped, off or on standby. Pausing keeps the active layout. The map opens at 112% with a button to fit the whole image. Settings take the place of the front face. Scroll inside the panel for additional controls and use the close button to go back.

The settings header and the editor show the version of the JavaScript currently loaded by the browser.

## Themes

- `vantis`: default dark appearance.
- `classic`: follows Home Assistant theme variables.
- `noctis`: follows active theme variables with dark Noctis-style fallbacks.

Optional entities are discovered at runtime when a unique matching entity belongs to the same device and the frontend exposes the entity registry. Manual configuration overrides discovery.

## Changelog

### 0.5.0

- Add multiple vacuum profiles in the visual editor or YAML.
- Swipe between robots or tap the name of the one you want to control.
- Show a progress bar for the selected vacuum and reserve the last clean time for the compact idle view.

### 0.4.0

- Choose a card size and save space when the robot is at rest.
- Open settings and floating menus without pushing other cards down.
- Switch between a closer map view and the full image.
- Widen the front bumper and align the contact shadow with the robot base.

### 0.3.0
- Refined robot geometry and returning animation.
- Child lock and voice volume controls.
- Last clean timestamp and optional device entity discovery.
- Vantis, Classic and Noctis appearance options.

### 0.2.0
- Floating custom cleaning menus.
- Smaller robot and reversed animated floor.
- Configurable labels and Romanian localization.
- Image/camera map view, rounded duration and visual configuration.

### 0.1.0
- Initial vacuum controls and animated robot.

## Compatibility

Controls depend on the features exposed by your vacuum integration. Map view displays the integration image, not interactive room selection. This project is in early development; version 0.5.0 has not yet been verified on a live Home Assistant instance.
