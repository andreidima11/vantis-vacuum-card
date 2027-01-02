# Vantis Vacuum Card

[![Release](https://img.shields.io/badge/release-v1.1.6-73b2ff)](https://github.com/andreidima11/vantis-vacuum-card/releases/latest) [![Marketplace](https://img.shields.io/badge/Marketplace-default-41bdf5)](#installation)

A Home Assistant dashboard card for robot vacuums and their cleaning stations. Start a clean, check the map, or see how long the mop has left to dry. Swipe between vacuums to control another floor.

![Downstairs vacuum cleaning with progress at 68 percent and the compact docked view with the last clean time](assets/robot.png)

**While cleaning**, the card shows area, duration, fan speed and optional progress. **At rest**, it folds down to the last clean time and a centered Play button. The station has its own [controls and diagnostics](#optional-dock).

## Installation

### Marketplace

1. Open Marketplace in Home Assistant and search for **Vantis Vacuum Card**.
2. Select the card, click **Download**, then reload your dashboard.
3. Edit your dashboard, add **Vantis Vacuum Card** and choose a vacuum.

### If the card doesn't appear in search

1. Open the Marketplace menu and choose **Custom repositories**.
2. Add `https://github.com/andreidima11/vantis-vacuum-card` under **Dashboard**.
3. Return to Marketplace and follow the installation steps above.

### Manual installation

Download [vantis-vacuum-card.js](https://github.com/andreidima11/vantis-vacuum-card/releases/latest/download/vantis-vacuum-card.js) to `/config/www/` and register `/local/vantis-vacuum-card.js` as a JavaScript module in your dashboard resources.

## Configuration

A single vacuum entity is enough to get started.

```yaml
type: custom:vantis-vacuum-card
entity: vacuum.downstairs
```

The card looks for matching sensors on the vacuum's device. If a sensor is missing or several match, select it in **Entities**. Manual choices take priority.

### Compact view

Enable **Appearance → Compact view** or add `compact: true` to a vacuum profile. The small view shows the animated robot, status and battery. It shows cleaning progress when available and the last clean time at rest.

With **Station** enabled, the compact view switches to the station animation during mop washing, drying or dust emptying. The battery stays at the upper right. Washing and emptying show only the activity and animation alongside the battery and optional title. The robot view returns when the task ends.

To show a countdown during drying, open **Station → Mop drying → Mop drying time remaining** and select a remaining-time sensor (`dock_drying_time_entity`). Clear the field to hide the countdown.

Tap anywhere to open the full card at your chosen size. You can then use the controls, open the station or swipe between vacuums. Tap the up arrow or press Escape to collapse the card. Opening it sends no command to the vacuum. Leave the dashboard row height on automatic.

### Visual editor

Select **Vacuum 1** at the top and choose a vacuum entity. Each profile has four tabs.

- **Appearance** controls the title, title visibility, compact view, language, size and theme.
- **Entities** connects the map, sensors and device controls.
- **Station** adds a dock to the selected vacuum.
- **Labels** lets you rename individual fields. Clear a field to restore its default. Each label appears wherever its value is shown. For example, the area label appears during a clean and the last clean label appears at rest.

Choose **Auto** to follow Home Assistant, **Română** for Romanian or **English** for English. The YAML values are `auto`, `ro` and `en`. Automatic mode falls back to English for other languages. Integration-specific options may keep their original names.

<details>
<summary>Full vacuum configuration and labels</summary>

```yaml
type: custom:vantis-vacuum-card
entity: vacuum.roborock
name: Robot
show_title: true
theme: vantis
size: medium
language: auto
# child_lock_entity: switch.robot_child_lock
# voice_volume_entity: number.robot_voice_volume
# last_clean_entity: sensor.robot_last_clean_end
# status_entity: sensor.robot_status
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

In YAML, use `area_label`, `duration_label`, `fan_speed_label`, `progress_label`, `last_clean_label`, `battery_label`, `map_label`, `robot_label`, `mop_mode_label`, `water_level_label`, `cleaning_mode_label`, `child_lock_label` and `voice_volume_label`.

</details>

## Multiple vacuums

Choose **+ Add** to open a new profile tab. It starts with the current profile's appearance and language. The title, labels and entity fields start empty. Choose a vacuum to include the profile in the saved card. Removing a profile leaves the device in Home Assistant.

The original `entity` stays first. Add other robots under `vacuums`. Each entry accepts the same settings. When omitted in YAML, size, theme, title visibility, compact view and language inherit the top-level values. A single vacuum needs no list.

```yaml
type: custom:vantis-vacuum-card
entity: vacuum.downstairs
name: Downstairs
progress_entity: sensor.downstairs_cleaning_progress
last_clean_entity: sensor.downstairs_last_clean_end
vacuums:
  - entity: vacuum.upstairs
    name: Upstairs
    theme: classic
    language: en
    area_label: Floor area
    progress_entity: sensor.upstairs_cleaning_progress
    last_clean_entity: sensor.upstairs_last_clean_end
  - entity: vacuum.office
    name: Office
```

On the dashboard, swipe left or right across the robot or map, or tap a name below the card. The highlighted name identifies the target for commands. Switching vacuums closes settings and returns to the robot view. Selection stays local to the card and resets to the first vacuum on page reload.

## Controls

Use the main card to start or pause, stop (`vacuum.stop`) or return to the dock. The return button calls `vacuum.return_to_base` even if you have not configured a station. Only the station tabs, artwork and station-specific controls depend on that setting. At rest, Stop disappears and Play sits in the center. A spinner marks a pending command and blocks repeated taps on that button. If Home Assistant reports an error or the expected state is missing after 12 seconds, the card displays a message and releases the button.

Settings groups fan speed and cleaning modes under **Cleaning**, and child lock and voice volume under **Device**. When only one group is available, its controls open directly.

## Optional dock

Open **Station** in a vacuum profile and choose **Add dock**. Pick one entity belonging to the station, such as **Dock error**, then use **Fill from device**. This fills blank fields with unique matches on the same Home Assistant device. Check the assignments and select any remaining entities manually. You can also name the station and change the labels in this tab.

![Station with the robot docked during mop drying and the empty station showing water, fluid and error diagnostics](assets/station.png)

*The images show the card rendered in Chrome with sample Home Assistant states and stand-in icons. Available readings and commands depend on your integration.*

The **Robot** and **Station** tabs switch views. Opening the station never sends a return command. The robot appears in its bay when the vacuum reports `docked`. Washing, drying and dust emptying have separate animations. For drying, the activity sensor takes priority over the switch. The countdown uses the reported time and unit.

Select **Station → Diagnostics → Dock error** (`dock_error_entity`) to show station faults on the robot card. Both compact and full views replace the last clean time with the error message until the fault clears. Cleaning progress stays visible. An unavailable sensor does not trigger a warning.

**Controls** shows the connected actions, child lock and emptying mode. **Diagnostics** shows the configured supplies, water tanks, alerts and maintenance times. The resolve button calls the configured Home Assistant button. A hidden station keeps its settings. Each vacuum has its own station.

<details>
<summary>Station configuration in YAML</summary>

Add any of these keys to the relevant vacuum profile. Replace the example entity IDs with those in your installation. The three quick actions accept switches or buttons. A button alone cannot tell the card whether a process is running.

```yaml
show_dock: true
dock_name: Downstairs station
dock_emptying_entity: switch.base_dust_emptying
dock_drying_entity: switch.base_mop_drying
dock_washing_entity: switch.base_mop_washing
dock_child_lock_entity: switch.base_child_lock
dock_empty_mode_entity: select.base_empty_mode
dock_clean_water_entity: binary_sensor.base_clean_water_box
dock_fluid_entity: binary_sensor.base_cleaning_fluid
dock_dirty_water_entity: binary_sensor.base_dirty_water_box
dock_error_entity: sensor.base_dock_error
dock_drying_status_entity: binary_sensor.base_mop_drying
dock_drying_time_entity: sensor.base_mop_drying_remaining_time
dock_strainer_entity: sensor.base_strainer_time_left
dock_resolve_entity: button.base_resolve_dock_error
dock_clean_water_label: Fresh water
```

</details>

## Status

Choose **Entities → Status** for each vacuum to display a more detailed state under its title. Use `status_entity` in YAML and optionally set `status_label` as a prefix. A missing, empty, unknown or unavailable status falls back to the vacuum state. The vacuum itself still drives animations, layout and commands.

## Progress and cleaning history

Set **Progress** (`progress_entity`) to a percentage from 0 to 100. You can use a `sensor`, `number` or `input_number`. A unique matching percentage sensor on the same device is picked up automatically. Use `progress_label` to rename the bar. Missing, invalid and out-of-range readings hide it.

The progress bar glows at the current percentage. A highlight moves across the fill during cleaning, unless your device requests reduced motion. Pausing stops the highlight and turns the bar amber in Vantis and Noctis. Classic uses the dashboard colors. In compact view, the percentage sits below the battery. On cards at least 360 px wide, elapsed cleaning time appears beside the status when available.

At rest the card hides area, duration, fan speed and progress. It shows the last clean time if available. In every other state the last clean time is hidden.

## Layout

Choose **Small**, **Medium** or **Large** in the visual editor. In YAML use `size: small`, `size: medium` (default) or `size: large`. The dashboard sets the column width. The size setting scales the scene, spacing, controls and type within that column. Leave the dashboard row height on automatic to allow the card to shrink.

The robot view folds down when the vacuum is idle, docked, stopped, off or on standby. Pausing keeps the active layout. The map opens at 112% with a button to fit the whole image. Settings take the place of the front face. Scroll inside the panel for additional controls and use the close button to go back.

The settings header and the editor show the version of the JavaScript currently loaded by the browser.

## Themes

- `vantis`: default dark appearance.
- `classic`: follows Home Assistant theme variables.
- `noctis`: follows active theme variables with dark Noctis-style fallbacks.

## Changelog

### 1.1.6

- Show station faults in place of the last clean time and translate “Water empty” as “Apă insuficientă” in Romanian.

### 1.1.5

- Match the progress bar and typography to Vantis Dishwasher Card in both views. The compact layout keeps the battery at the upper right and uses the full width below the text for progress.

### 1.1.4

- Keep the compact battery at the upper right and remove the battery gauge.
- Group the optional remaining-time sensor with the mop drying status. Hide the countdown during washing and emptying.

### 1.1.3

- Restore the return button on vacuum profiles without a station.
- Center compact card details beside the artwork. Show the drying countdown on a separate line and use a battery gauge when the status would otherwise sit alone.

### 1.1.2

- Show live station activity in compact view and hide station features on profiles without a station.

### 1.1.1

- The robot now backs into the same white dock shown in the Station tab. The floor stays still and the dock light turns green at the end of each approach.

### 1.1.0

- Add an optional compact view for each vacuum. Tap to expand and use the controls.

### 1.0.1

- Replace the ring over the robot during [mop washing](assets/washing.svg) with ripples in the station tray and bubbles at the sides.

### 1.0.0

- Publish the first stable release under the MIT license and validate the dashboard plugin before publishing.

### 0.7.1

- Keep the vacuum the same width and height in the Robot and Station views.
- Resize the charging bay to fit the robot and update the dashboard previews.

### 0.7.0

- Add a station to each vacuum profile, with a live view of its charging bay, controls and diagnostic readings.
- Fill in matching dock entities from a selected Home Assistant device.
- Translate “Returning home” and related status variants into Romanian.

### 0.6.2

- Choose an optional status entity for each vacuum.

### 0.6.1

- Keep the floor still while the robot approaches the dock.
- Keep touch feedback inside the round buttons.
- Hide Stop and center Play when the robot is at rest.

### 0.6.0

- Configure each vacuum in a separate tab with its own appearance, language, entities and labels.
- Save custom labels as you type and restore defaults by clearing them.
- Use Stop from the main card and see pending commands immediately.
- Group cleaning and device settings, fade the floor at the edges and separate the map button from the cleaning history.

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

Map view displays an image or camera feed. Room selection is unavailable. The [browser checks](tests/card.html) use simulated Home Assistant states and cover profile switching, commands, translations, layout and station activity.

## License

[MIT](LICENSE) © 2026 andreidima11
