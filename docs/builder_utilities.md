# Builder Utilities

The builder utilities (`builders/`) simplify the creation of Discord embeds, sections, containers, buttons, menus, and other interactive components by wrapping Discord.js's official builders. The builder utilities are organized into three categories: **visual**, **interactive**, and **attachments**.

> [!NOTE]
> Builders still take the same kinds of values Discord.js builders do - and they'll warn + truncate if you go past the limits in [`constraints.json`](../src/config/constraints.json) (for example description 4000, title 256, 3 texts/section, 10 components/container, 5/row, 25 menu options). See [Configs and Database](configs_and_database.md#constraintsjson).

You can see them in action through the example commands:

- `/v2-examples` (in [v2examples.js](../src/commands/serverLocked/test/v2examples.js))
- `/v1-examples` (in [v1examples.js](../src/commands/serverLocked/test/v1examples.js))

For reference, see the official Discord.js documentation:

- [Display Components](https://www.discordjs.guide/legacy/popular-topics/display-components) (`V2`)
- [Embeds](https://www.discordjs.guide/legacy/popular-topics/embeds)
- [Buttons](https://www.discordjs.guide/legacy/interactive-components/buttons)
- [Select Menus](https://www.discordjs.guide/legacy/interactive-components/select-menus)

> [!IMPORTANT]
> In all the following builders, values enclosed in braces are optional unless specified otherwise.

<details>
  <summary><h3>Content</h3></summary>

- [visualUtils.js](#visualutilsjs)
  - [makeTextDisplay | `V2`](#maketextdisplay--v2)
  - [makeTitleDisplay | `V2`](#maketitledisplay--v2)
  - [makeSeparator | `V2`](#makeseparator--v2)
  - [makeSection | `V2`](#makesection--v2)
  - [makeContainer | `V2`](#makecontainer--v2)
  - [makeEmbed](#makeembed)
  - [makeSafeEmbeds](#makesafeembeds)
  - [makeRefEmbed](#makerefembed)
  - [makeEmbedMimic | `V2`](#makeembedmimic--v2)
- [interactiveUtils.js](#interactiveutilsjs)
  - [makeButton](#makebutton)
  - [makeSelectMenu](#makeselectmenu)
  - [makeUserSelectMenu](#makeuserselectmenu)
  - [makeRoleSelectMenu](#makeroleselectmenu)
  - [makeChannelSelectMenu](#makechannelselectmenu)
  - [makeMentionableSelectMenu](#makementionableselectmenu)
  - [makeRow](#makerow)
  - [makeLinkRow](#makelinkrow)
  - [stripCompsFromPayload](#stripcompsfrompayload)
- [attachmentUtils.js](#attachmentutilsjs)
  - [makeAttachment](#makeattachment)
  - [makeJSONAttachment](#makejsonattachment)
  - [makeThumbnail | `V2`](#makethumbnail--v2)
  - [makeFile](#makefile)
  - [makeGalleryItem | `V2`](#makegalleryitem--v2)
  - [makeMediaGallery | `V2`](#makemediagallery--v2)
- [builderHelpers.js](#builderhelpersjs)
  - [fetchFromEnum](#fetchfromenum)
  - [getMemberColor](#getmembercolor)

</details>
<hr>

# visualUtils.js

> [!NOTE]
> The snippets below assume you're in a `commandsLib` file - `utilsLib` and `color` are already in scope from `module.exports = ({ utilsLib, ... info: { color } }) => {`<br>
> (see [`templates/commandsLib.js`](../templates/commandsLib.js))

## makeTextDisplay | `V2`

```js
utilsLib.makeTextDisplay(content <string>);
```

Creates a text display from content.

## makeTitleDisplay | `V2`

```js
utilsLib.makeTitleDisplay(content <string>);
```

Variant of makeTextDisplay, make a text display that can be used as a title in containers.

## makeSeparator | `V2`

```js
utilsLib.makeSeparator({ divider <boolean>, spacing <string/SeparatorSpacingSize option> });
```

Creates a separator.

## makeSection | `V2`

```js
utilsLib.makeSection(textDisplays <[TextDisplay]>, accessory <button or thumbnail>);
```

Creates a section. If no `accessory` was given, it warns and returns plain text displays. Example usage:

```js
const msgs = ["Example text 1", "Example text 2", "Example text 3"];
const textDisplays = msgs.map(utilsLib.makeTextDisplay); //create text display
const button = utilsLib.makeButton("Button inside a Section", { customId: "exampleButton", style: "Primary" }); //create button with style "Primary"

//[Reply]
const section = utilsLib.makeSection(textDisplays, button); //create a section
await interaction.reply({ components: [section], ...utilsLib.useV2 });
```

## makeContainer | `V2`

```js
utilsLib.makeContainer(components <[Component]>, color <hex or int>);
```

Creates a container. Example usage:

```js
const textDisplay = utilsLib.makeTextDisplay("Example text"); //create text display
const separator = utilsLib.makeSeparator(); //create a separator
const userSelectMenu = utilsLib.makeUserSelectMenu("exampleSelect", { placeholder: "Select users" }); //create a user select menu

//[Reply]
const container = utilsLib.makeContainer([textDisplay, separator, userSelectMenu], color.bot); //create a container
await interaction.reply({ components: [container], ...utilsLib.useV2 });
```

## makeEmbed

```js
utilsLib.makeEmbed({ title <string>, url <url>, author <object>, desc <string>, thumbnail <url>, fields <[object]>, image <url>, color <int>, footer <object>, timestamp <Date/int> });
```

- `author` shape: `{ name <string>, iconURL <optional url>, url <optional url> }`
- `fields` shape: `{ name <string>, value <string>, inline <optional boolean> }`
- `footer` shape: `{ text <string>, iconURL <optional url> }`

Builds an embed from given values.

Example simple embed:

```js
const embed = utilsLib.makeEmbed({ title: "Example", desc: "Example description", color: color.bot }); //create an embed
await interaction.reply({ embeds: [embed] });
```

Example embed with fields:

```js
const fields = [
  { name: "Field 1", value: "Value 1" },
  { name: "Field 2", value: "Value 2" },
];
const embed = utilsLib.makeEmbed({ title: "Example", fields, color: color.bot }); //create an embed
await interaction.reply({ embeds: [embed] });
```

## makeSafeEmbeds

```js
utilsLib.makeSafeEmbeds(options <object>);
```

Options shape: same as **`makeEmbed`**.

Counterpart to **`batchSendEmbeds`** for **description length** before batching.<br>
If `desc` fits within Discord limits (4000 characters), returns a one-element array `[makeEmbed(options)]`. If longer, splits `desc` at sensible boundaries (paragraph breaks, newlines, sentence ends, then spaces) and returns multiple embeds:

- **First** embed - title, url, author, thumbnail, and the first description chunk (no fields/image/footer/timestamp on middle chunks).
- **Middle** embeds - description chunks only.
- **Last** embed - final description chunk plus fields, image, footer, and timestamp from the original options.

Blockquote lines (`> …`) are continued across splits when a chunk breaks mid-line.

Example usage:

```js
const longDesc = "…"; //over 4000 characters
const embeds = utilsLib.makeSafeEmbeds({ title: "Report", desc: longDesc, color: color.bot });
await utilsLib.batchSendEmbeds(embeds, commandContext, { crop: true, cropMsg: "…content truncated." });
```

## makeRefEmbed

```js
await utilsLib.makeRefEmbed({ message <Message>, author <Member/User>, messageID <string>, channel <Channel>, guild <Guild> });
```

Creates a reference embed and a link button row (via **`makeLinkRow`**). Returns **`null`** when the message has no displayable content (empty content and no embed/component placeholders). Summary includes content + embed/component counts, not full footer/title from the source.

Can work in one of two ways:

1. Receiving `messageID`, `channel`, and optionally `guild`, example usage:

```js
const messageID = interaction.options.getString("message-id");
const reference = await utilsLib.makeRefEmbed({ messageID, channel: interaction.channel, guild: interaction.guild }); //create reference
if (!reference) return await interaction.reply(`Couldn't find message with ID "${messageID}".`);

//[Reply]
const { embed, row } = reference; //row is a components array from makeLinkRow, or null
await interaction.reply({ embeds: [embed], components: row ?? [] });
```

2. Receiving `message` and optionally `author`, example usage:

```js
const messageID = interaction.options.getString("message-id");
const foundMessage = await utilsLib.findMessage(messageID, interaction.channel); //foundMessage = { message, author }
if (!foundMessage) return await interaction.reply(`Couldn't find message with ID "${messageID}".`);

const reference = await utilsLib.makeRefEmbed(foundMessage); //create reference
if (!reference) return await interaction.reply(`Couldn't create reference for message with ID "${messageID}".`);

//[Reply]
const { embed, row } = reference;
await interaction.reply({ embeds: [embed], components: row ?? [] });
```

## makeEmbedMimic | `V2`

```js
utilsLib.makeEmbedMimic({ title <string>, url <url>, author <object>, desc <string>, thumbnail <url>, fields <[object]>, image <url>, color <int>, footer <object>, timestamp <Date/int> });
```

Creates an embed-like container, accepts all values that `utilsLib.makeEmbed` accepts.

Embed usage:

```js
//embed usage:
const embed = utilsLib.makeEmbed({ title: "Example", desc: "Example description", color: color.bot });
await interaction.reply({ embeds: [embed] });

//embed mimic usage:
const embedMimic = utilsLib.makeEmbedMimic({ title: "Example", desc: "Example description", color: color.bot });
await interaction.reply({ components: [embedMimic], ...utilsLib.useV2 });
```

> [!NOTE]
> There's no easy way to mimic inline fields with containers and sections, so embed mimics with fields will look different from real embeds. Mimics render **author name** (text link) and **footer text + timestamp** (small text), but not author/footer **avatar** icons.

# interactiveUtils.js

## makeButton

```js
utilsLib.makeButton(label <string>, { customId <string>, url <url>, style <ButtonStyle>, emoji <emoji string>, disabled <boolean> });
```

Creates a button. Requires either `customId` or `url` (throws if both are missing).<br>
`style` defaults to **Secondary** for customId buttons. Link buttons use `ButtonStyle.Link`. String style names are resolved via `fetchFromEnum`.

## makeSelectMenu

```js
utilsLib.makeSelectMenu(customId <string>, options <[{ label <string>, value <string>, … }]>, { placeholder <string>, minValues <int>, maxValues <int> });
```

Creates a string select menu from an array of options. Each option is a Discord select option object (`label` / `value`, plus optional config fields Discord.js supports).

```js
const options = [
  { label: "Option A", value: "a" },
  { label: "Option B", value: "b" },
  { label: "Option C", value: "c" },
];
const config = {
  placeholder: "None selected",
  minValues: 1,
  maxValues: options.length, //allow multi-select
};
const menu = utilsLib.makeSelectMenu("example.select", options, config);
const row = utilsLib.makeRow([menu]);
await interaction.reply({ content: "Pick one or more", components: [row] });
```

In the select-menu component handler, selected values are on the context as **`interaction.values`**:

```js
const interaction = await commandContext.prepareExecution(access, hidden);
if (!interaction) return;

const selected = interaction.values; //[string] of option values
await interaction.reply(`You selected: ${selected.join(", ")}.`);
```

## makeUserSelectMenu

```js
utilsLib.makeUserSelectMenu(customId <string>, { placeholder <string>, minValues <int>, maxValues <int> });
```

Creates a user select menu.

## makeRoleSelectMenu

```js
utilsLib.makeRoleSelectMenu(customId <string>, { placeholder <string>, minValues <int>, maxValues <int> });
```

Creates a role select menu.

## makeChannelSelectMenu

```js
utilsLib.makeChannelSelectMenu(customId <string>, { placeholder <string>, minValues <int>, maxValues <int>, channelType <string/ChannelType option> });
```

Creates a channel select menu. Config key is **`channelType`** (singular), passed to `setChannelTypes` via `fetchFromEnum`. `minValues` / `maxValues` default to **1**.

## makeMentionableSelectMenu

```js
utilsLib.makeMentionableSelectMenu(customId <string>, { placeholder <string>, minValues <int>, maxValues <int> });
```

Creates a mentionable (user & role) select menu.

## makeRow

```js
utilsLib.makeRow(components <[Component]>);
```

Creates an action row from an array of components.

## makeLinkRow

```js
utilsLib.makeLinkRow(label <string>, url <string>);
```

Builds a link button and wraps it in an action row array - returns **`[ActionRow]`** ready for a message `components` array, or **`null`** if `url` is missing.

Example usage:

```js
const linkRow = utilsLib.makeLinkRow("Jump to message", message.url);
await interaction.reply({ embeds: [embed], components: linkRow ?? [] });
```

## stripCompsFromPayload

```js
utilsLib.stripCompsFromPayload(payload <object>, customIds <[string]>);
```

Payload shape: `{ content <string>, embeds <[Embed]>, components <[Component]>, flags <MessageFlags>, attachments <[Attachment]>, files <[File]> }`

Returns a payload object without the components whose IDs are in `customIds`.<br>
`stripEphemeralToggle` is a thin wrapper that calls this with `["toggle.hidden", "toggle.public"]`.

```js
const filteredPayload = utilsLib.stripCompsFromPayload(interaction.message, ["toggle.hidden", "toggle.public"]);
await interaction.update(filteredPayload);
```

# attachmentUtils.js

## makeAttachment

```js
utilsLib.makeAttachment(filePath <string>, data <optional AttachmentData>);
```

Data shape: `{ description <string>, duration <int>, name <string>, title <string>, waveform <string> }`

Creates an attachment from a file path (local or url).

Example usage:

```js
const filePath = utilsLib.relativePathToAbs("./config/info.json");
const file = utilsLib.makeAttachment(filePath, { name: "example.json" });
const fileAttachment = utilsLib.makeFile("attachment://example.json"); //name has to match attachment file
```

## makeJSONAttachment

```js
utilsLib.makeJSONAttachment(data <JSON-serializable>, filename <string>);
```

Turns data into a `.json` file attachment via `makeAttachment`.<br>
Default filename is `"unnamed"`. Returns **`null`** when `data` is empty (empty array/string, or falsy).

## makeThumbnail | `V2`

```js
utilsLib.makeThumbnail(url <url>, { desc <string> });
```

Creates a thumbnail from a URL.

## makeFile

```js
utilsLib.makeFile(url <url>, { spoiler <boolean> });
```

Creates a file from a URL.

## makeGalleryItem | `V2`

```js
utilsLib.makeGalleryItem(url <url>, { desc <string>, spoiler <boolean> });
```

Creates a media gallery item from a URL.

## makeMediaGallery | `V2`

```js
utilsLib.makeMediaGallery(galleryItems <[MediaGalleryItem]>);
```

Creates a media gallery from media gallery item array.

# builderHelpers.js

## fetchFromEnum

```js
utilsLib.fetchFromEnum(optionsEnum <Enum>, option <string/enum option>);
```

Normalizes strings and enum options. Returns **`null`** if no match. Example usages:

```js
utilsLib.fetchFromEnum(ButtonStyle, style); //makes style = "Secondary" and style = ButtonStyle.Secondary valid
utilsLib.fetchFromEnum(ChannelType, channelType); //makes channelType = "GuildText" and channelType = ChannelType.GuildText valid
utilsLib.fetchFromEnum(SeparatorSpacingSize, spacing); //makes spacing = "Small" and spacing = SeparatorSpacingSize.Small valid
```

## getMemberColor

```js
utilsLib.getMemberColor(member <Member>);
```

Retrieves the member's username color. If the color is `#000000` (no color), it is adjusted to `#ffffff` (white), which is the default color for usernames without colored roles.<br>
(The color is often used for embeds and containers, hence why this function is here)

---

[<- Back to Main Page](../)
