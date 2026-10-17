//[Imports]
const { TextDisplayBuilder, SeparatorBuilder, SectionBuilder, ContainerBuilder, EmbedBuilder } = require("discord.js");
const { ComponentType, SeparatorSpacingSize } = require("discord.js");
//[Variables]
const { MAX_LEN_DESC, MAX_TEXTS_IN_SECTION, MAX_COMPS_IN_CONTAINER, MAX_LEN_TITLE_EMBED, MAX_FIELDS_IN_EMBED } = require("../../../config/constraints.json"); //prettier-ignore

module.exports = ({ utilsLib }) => {
  //[Build custom text display]
  utilsLib.makeTextDisplay = (content) => {
    if (content.length > MAX_LEN_DESC)
      utilsLib.warn("makeTextDisplay", `Received content of ${content.length} (max ${MAX_LEN_DESC}).`);

    return new TextDisplayBuilder({ content: content.slice(0, MAX_LEN_DESC) });
  };
  //[Build custom title text display]
  utilsLib.makeTitleDisplay = (content) => {
    if (content.length > MAX_LEN_TITLE_EMBED)
      utilsLib.warn("makeTitleDisplay", `Received content of ${content.length} (max ${MAX_LEN_TITLE_EMBED}).`);

    const title = content.slice(0, MAX_LEN_TITLE_EMBED);
    return new TextDisplayBuilder({ content: `### ${title}` });
  };

  //[Build a separator]
  utilsLib.makeSeparator = ({ divider = true, spacing } = {}) => {
    const separator = new SeparatorBuilder()
      .setDivider(divider)
      .setSpacing(utilsLib.fetchFromEnum(SeparatorSpacingSize, spacing) ?? SeparatorSpacingSize.Small);
    return separator;
  };

  //[Build custom section]
  utilsLib.makeSection = (textDisplays = [], accessory) => {
    if (!accessory) {
      utilsLib.warn("makeSection", "Didn't receive an accessory.");
      return textDisplays; //sections need an accessory
    }
    if (textDisplays.length > MAX_TEXTS_IN_SECTION)
      utilsLib.warn("makeSection", `Received ${textDisplays.length} text items (max ${MAX_TEXTS_IN_SECTION}).`);

    const section = new SectionBuilder({ components: textDisplays?.slice(0, MAX_TEXTS_IN_SECTION) });
    if (accessory.data.type === ComponentType.Button) section.setButtonAccessory(accessory);
    else section.setThumbnailAccessory(accessory);
    return section;
  };

  //[Build custom container]
  utilsLib.makeContainer = (components = [], color = null) => {
    if (components?.length > MAX_COMPS_IN_CONTAINER)
      utilsLib.warn("makeContainer", `Received ${components.length} components (max ${MAX_COMPS_IN_CONTAINER}).`);

    const container = new ContainerBuilder({ components: components?.slice(0, MAX_COMPS_IN_CONTAINER) });
    if (color) {
      const intColor = typeof color === "string" ? Number(color.replace("#", "0x")) : color;
      container.setAccentColor(intColor);
    }

    return container;
  };

  //[Build custom embed]
  utilsLib.makeEmbed = ({ title, url, author, desc, thumbnail, fields, image, color, footer, timestamp } = {}) => {
    if (title?.length > MAX_LEN_TITLE_EMBED)
      utilsLib.warn("makeEmbed", `Received title of length ${title.length} (max ${MAX_LEN_TITLE_EMBED}).`);
    if (desc?.length > MAX_LEN_DESC)
      utilsLib.warn("makeEmbed", `Received description of length ${desc.length} (max ${MAX_LEN_DESC}).`);
    if (fields?.length > MAX_FIELDS_IN_EMBED)
      utilsLib.warn("makeEmbed", `Received ${fields.length} fields (max ${MAX_FIELDS_IN_EMBED}).`);

    const embed = new EmbedBuilder()
      .setTitle(title?.slice(0, MAX_LEN_TITLE_EMBED) ?? null)
      .setURL(url ?? null)
      .setAuthor(author ?? null)
      .setDescription(desc?.slice(0, MAX_LEN_DESC) ?? null)
      .setThumbnail(thumbnail ?? null)
      .addFields(fields?.slice(0, MAX_FIELDS_IN_EMBED) ?? [])
      .setImage(image ?? null)
      .setFooter(footer ?? null);
    if (color) embed.setColor(color);
    if (timestamp !== undefined) {
      if (timestamp) embed.setTimestamp(timestamp);
      else embed.setTimestamp();
    }
    return embed;
  };

  //[Build embeds with long descriptions]
  utilsLib.makeSafeEmbeds = (options = {}) => {
    const { desc } = options;
    //short description
    if (!desc || desc.length < MAX_LEN_DESC) return [utilsLib.makeEmbed(options)];

    //long description
    const descChunks = splitDescIntoChunks(desc);
    const embeds = [];
    descChunks.forEach((chunk, index) => {
      let embedOptions = {};
      //first embed
      if (index === 0)
        embedOptions = { ...options, fields: undefined, image: undefined, footer: undefined, timestamp: undefined };
      //last embed
      else if (index === descChunks.length - 1)
        embedOptions = { ...options, title: undefined, url: undefined, author: undefined, thumbnail: undefined };

      embeds.push(utilsLib.makeEmbed({ ...embedOptions, desc: chunk }));
    });
    return embeds;
  };
  //[Split description by length]
  function splitDescIntoChunks(fullDesc) {
    const chunks = [];
    const minChunk = Math.min(200, Math.max(1, Math.floor(MAX_LEN_DESC * 0.15)));
    let remaining = fullDesc;
    while (remaining.length > MAX_LEN_DESC) {
      const maxEnd = MAX_LEN_DESC;
      const end = findDescChunkEnd(remaining, maxEnd, minChunk);
      const textBeforeSplit = remaining;
      chunks.push(remaining.slice(0, end));
      remaining = remaining.slice(end).replace(/^\n+/, "");
      remaining = prefixBlockquoteContinuation(remaining, textBeforeSplit, end);
    }
    if (remaining.length) chunks.push(remaining);
    return chunks;
  }
  //[Prepend > marker when a split lands mid-line]
  function prefixBlockquoteContinuation(continuation, textBeforeSplit, splitEnd) {
    if (!continuation || continuation.startsWith("> ")) return continuation;

    const lastNewline = textBeforeSplit.lastIndexOf("\n", splitEnd - 1);
    const paragraphStart = lastNewline === -1 ? 0 : lastNewline + 1;
    if (!textBeforeSplit.slice(paragraphStart).startsWith("> ")) return continuation;

    return `> ${continuation}`;
  }
  //[Find best chunk end index]
  function findDescChunkEnd(text, maxEnd, minChunk) {
    //empty line (paragraph break)
    for (let end = maxEnd; end >= minChunk; end--) {
      if (end >= 2 && text[end - 1] === "\n" && text[end - 2] === "\n") return end;
    }
    //newline
    for (let end = maxEnd; end >= minChunk; end--) {
      if (text[end - 1] === "\n") return end;
    }
    //sentence end (.!?)
    for (let end = maxEnd; end >= minChunk; end--) {
      if (end >= 2 && /[.!?]/.test(text[end - 2]) && text[end - 1] === " ") return end;
    }
    //spaces
    const spaceEnd = text.lastIndexOf(" ", maxEnd - 1);
    if (spaceEnd >= minChunk) return spaceEnd;
    return maxEnd;
  }

  //[Build message reference embed]
  utilsLib.makeRefEmbed = async ({ message, author, messageID = null, channel = null, guild = null } = {}) => {
    if (!message) {
      if (!messageID || !channel) return null;
      //find message
      const foundMessage = await utilsLib.findMessage(messageID, channel, guild);
      if (!foundMessage) return null;
      message = foundMessage.message;
      author = foundMessage.author;
    }
    if (!author) author = message.author;

    //format message content
    const desc = [
      message.content || "",
      message.embeds.length ? `[${utilsLib.endPlural("embed", message.embeds.length)}]` : "",
      message.components.length ? `[${utilsLib.endPlural("component", message.components.length)}]` : "",
    ]
      .filter(Boolean)
      .join("\n");
    if (!desc) return null;

    //format author
    const name = author.displayName || author.globalName || author.username;
    const msgAuthor = { name, iconURL: author.displayAvatarURL(), url: message.url };
    const color = utilsLib.getMemberColor(author);

    //make embed & add button
    const embed = utilsLib.makeEmbed({ desc, author: msgAuthor, color, timestamp: message.createdTimestamp });
    const row = utilsLib.makeLinkRow("Jump to message", message.url);
    return { embed, row };
  };

  //[Mimic embed layout using V2 components]
  utilsLib.makeEmbedMimic = ({ title, url, author, desc, thumbnail, fields, image, color, footer, timestamp } = {}) => {
    if (title?.length > MAX_LEN_TITLE_EMBED)
      utilsLib.warn("makeEmbedMimic", `Received title of length ${title.length} (max ${MAX_LEN_TITLE_EMBED}).`);
    if (desc?.length > MAX_LEN_DESC)
      utilsLib.warn("makeEmbedMimic", `Received description of length ${desc.length} (max ${MAX_LEN_DESC}).`);
    if (fields?.length > MAX_FIELDS_IN_EMBED)
      utilsLib.warn("makeEmbedMimic", `Received ${fields.length} fields (max ${MAX_FIELDS_IN_EMBED}).`);

    const components = [];

    //author
    if (author) {
      const authorLine = author.url ? `[${author.name}](${author.url})` : author.name;
      const authorDisplay = utilsLib.makeTextDisplay(authorLine);
      components.push(authorDisplay);
    }

    let textDisplays = [];

    //title & url
    if (title) {
      const choppedTitle = title.slice(0, MAX_LEN_TITLE_EMBED);
      const titleDisplay = utilsLib.makeTitleDisplay(url ? `[${choppedTitle}](${url})` : choppedTitle); //format like embed titles
      textDisplays.push(titleDisplay);
    }
    //description
    if (desc) {
      const descDisplay = utilsLib.makeTextDisplay(desc.slice(0, MAX_LEN_DESC));
      textDisplays.push(descDisplay);
    }

    //fields
    if (fields?.length) {
      for (const field of fields.slice(0, MAX_FIELDS_IN_EMBED)) {
        const fieldDisplay = utilsLib.makeTextDisplay(`**${field.name}**\n${field.value}`);
        textDisplays.push(fieldDisplay);
      }
    }

    //thumbnail
    if (thumbnail) {
      const accessory = utilsLib.makeThumbnail(thumbnail);
      const section = utilsLib.makeSection(textDisplays.slice(0, MAX_TEXTS_IN_SECTION), accessory);
      components.push(section);
      textDisplays = textDisplays.slice(MAX_TEXTS_IN_SECTION);
    }
    if (textDisplays.length) components.push(...textDisplays);

    //image
    if (image) {
      const galleryItem = utilsLib.makeGalleryItem(image);
      const imageDisplay = utilsLib.makeMediaGallery([galleryItem]);
      components.push(imageDisplay);
    }

    //footer
    if (footer || timestamp) {
      const footerText = [footer?.text ?? null, timestamp ? utilsLib.unixFormat("full", { timestamp }) : null].filter(Boolean);
      const footerDisplay = utilsLib.makeTextDisplay(`-# ${footerText.join(" • ")}`);
      components.push(footerDisplay);
    }

    const container = utilsLib.makeContainer(components, color);
    return container;
  };
};
