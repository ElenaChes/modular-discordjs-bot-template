//[Imports]
const { ComponentType, MessageFlags } = require("discord.js");
const { CONTEXT_TYPES } = require("../../config/constants");
//[Variables]
const { MAX_LEN_COMP_CONTENT, MAX_COMPS_IN_MSG, MAX_LEN_EMBED_CONTENT, MAX_EMBEDS_IN_MSG, MAX_COMPS_IN_ROW } = require("../../config/constraints.json"); //prettier-ignore

module.exports = ({ utilsLib, info }) => {
  //[Get V2 flag]
  utilsLib.useV2 = { flags: MessageFlags.IsComponentsV2 };

  //[Build discord message url]
  utilsLib.messageUrl = (guildID, channelID, messageID) => `https://discord.com/channels/${guildID}/${channelID}/${messageID}`;

  //[Reply to interaction if it's not a plain message command]
  utilsLib.replyIfNotPlain = async (payload, commandContext, { check = true, toggle = false } = {}) => {
    if (commandContext.type === CONTEXT_TYPES.PlainMessage && check) return false;
    await replyOrToggle(payload, commandContext, { toggle });
    return true;
  };
  async function replyOrToggle(payload, commandContext, { toggle = false } = {}) {
    if (toggle) await utilsLib.sendWithEphemeralToggle(commandContext, payload);
    else await commandContext.replyOrEditReply(payload);
  }

  //[Handle sending a lot of components]
  utilsLib.batchSendComponents = async (componentArray, commandContext, options = {}) => {
    await batchSendItems(componentArray, commandContext, options, {
      getLength: getComponentLength,
      maxLenChars: MAX_LEN_COMP_CONTENT,
      maxInMsg: MAX_COMPS_IN_MSG,
      buildPayload: (items) => ({ components: items, ...utilsLib.useV2 }),
      addCropMsg: addCropMsgToLastComponent,
    });
  };
  function getComponentLength(component) {
    if (!component) return 0;

    switch (component.data?.type) {
      case ComponentType.TextDisplay:
        return component.data.content?.length || 0;

      case ComponentType.Container:
      case ComponentType.Section:
        return component.components.reduce((sum, c) => sum + getComponentLength(c), 0);

      default:
        return 0; //buttons, thumbnails, etc
    }
  }

  //[Handle sending a lot of embeds]
  utilsLib.batchSendEmbeds = async (embedArray, commandContext, options = {}) => {
    await batchSendItems(embedArray, commandContext, options, {
      getLength: getEmbedLength,
      maxLenChars: MAX_LEN_EMBED_CONTENT,
      maxInMsg: MAX_EMBEDS_IN_MSG,
      buildPayload: (items) => ({ embeds: items }),
      addCropMsg: addCropMsgToLastEmbed,
    });
  };
  function getEmbedLength(embed) {
    return (
      (embed.data.title?.length || 0) +
      (embed.data.description?.length || 0) +
      (embed.data.fields?.reduce((sum, f) => sum + (f.value.length || 0), 0) || 0)
    );
  }

  //[Redestrubute Components or Embeds]
  function redestributeItems(items, getLength, maxLenChars, maxInMsg) {
    let batches = [[]];
    let currentCatchIndex = 0;
    let currentBatchLength = 0;
    //process array into arrays array
    for (const item of items) {
      const len = getLength(item);
      currentBatchLength += len;

      if (currentBatchLength > maxLenChars || batches[currentCatchIndex].length >= maxInMsg) {
        currentCatchIndex++;
        batches.push([]);
        currentBatchLength = len;
      }
      batches[currentCatchIndex].push(item);
    }
    return batches;
  }

  //[Send batched embeds or components]
  async function batchSendItems(itemArray, commandContext, options, config) {
    const { channel, replyMsg, skipReply, toggle, crop, cropMsg } = options;
    const { getLength, maxLenChars, maxInMsg, buildPayload, addCropMsg } = config;

    if (!itemArray?.length)
      return await commandContext.replyOrEditReply(replyMsg || "Something went wrong while processing this response.");

    const targetChannel = channel || commandContext.channel;
    let batches = redestributeItems(itemArray, getLength, maxLenChars, maxInMsg);
    const hadOverflow = batches.length > 1;

    //[Crop to first batch only]
    if (crop) {
      if (hadOverflow && cropMsg) addCropMsg(batches[0], cropMsg);
      batches = [batches[0]];
    }

    let sentBatches = 0;

    //[No replies]
    if (skipReply) {
      await targetChannel.send(buildPayload(batches[0]));
      sentBatches++;
    }
    //[With replies]
    else if (!commandContext.ephemeral) {
      await replyOrToggle(buildPayload(batches[0]), commandContext, { toggle });
      sentBatches++;
    }
    //[Ephemeral replies]
    else if (crop || (batches.length === 1 && !(replyMsg && !info.appFlags?.silent))) {
      return await replyOrToggle(buildPayload(batches[0]), commandContext, { toggle });
    } else {
      await commandContext.replyOrEditReply(replyMsg || "** **");
    }

    //[Send rest of batches]
    if (!crop) {
      for (const batch of batches.slice(sentBatches)) {
        await targetChannel.send(buildPayload(batch));
      }
    }
  }

  //[Add crop message before existing embed footer]
  function addCropMsgToLastEmbed(embeds, cropMsg) {
    if (!embeds?.length || !cropMsg) return;
    const last = embeds[embeds.length - 1];
    const iconURL = last.data?.footer?.iconURL ?? null;
    const existing = last.data?.footer?.text ?? "";
    const text = existing ? `${cropMsg}\n${existing}` : cropMsg;
    last.setFooter({ text, iconURL });
  }

  //[Add crop message before existing content on last component]
  function addCropMsgToLastComponent(components, cropMsg) {
    if (!components?.length || !cropMsg) return;
    const lastDisplay = getLastTextDisplay(components[components.length - 1]);
    if (!lastDisplay) return;
    const existing = lastDisplay.data?.content ?? "";
    lastDisplay.setContent(existing ? `${cropMsg}\n${existing}` : cropMsg);
  }
  function getLastTextDisplay(component) {
    if (!component?.data) return null;
    if (component.data.type === ComponentType.TextDisplay) return component;

    const children = component.components;
    if (!children?.length) return null;
    for (let i = children.length - 1; i >= 0; i--) {
      const found = getLastTextDisplay(children[i]);
      if (found) return found;
    }
    return null;
  }

  //[Batch buttons into rows]
  utilsLib.batchButtonRows = (buttons) => {
    if (!buttons?.length) return null;
    const rows = [];
    for (let i = 0; i < buttons.length; i += MAX_COMPS_IN_ROW) {
      rows.push(utilsLib.makeRow(buttons.slice(i, i + MAX_COMPS_IN_ROW)));
    }
    return rows;
  };

  //[Get owner of a message - interaction response or plain reply]
  utilsLib.getMessageOwner = async (message) => {
    if (!message) return null;
    const { interactionMetadata, interaction, reference } = message;
    if (interactionMetadata?.user) return interactionMetadata?.user; //new API
    if (interaction?.user) return interaction?.user; //deprecated and might be empty
    if (reference?.messageId) {
      try {
        const refMsg = await message.fetchReference();
        return refMsg?.author;
      } catch {} //referenced message deleted or inaccessible
    }
    return null;
  };

  //[Find message and author by messageID]
  utilsLib.findMessage = async (messageID, channel, guild = null) => {
    try {
      const message = await utilsLib.fetchMessage(messageID, { channel });
      if (!message) return null;

      let author = message.author;
      if (guild) {
        const member = await utilsLib.fetchMember(author.id, { guild });
        if (member) author = member;
      }
      return { message, author };
    } catch {
      return null;
    }
  };

  //[Attach Keep Hidden & Make Public to hidden message]
  utilsLib.sendWithEphemeralToggle = async (commandContext, payload) => {
    if (!commandContext.ephemeral) return await commandContext.replyOrEditReply(payload); //already revealed
    const hiddenButton = utilsLib.makeButton("Keep Hidden", { customId: "toggle.hidden", style: "Secondary" });
    const publicButton = utilsLib.makeButton("Make Public", { customId: "toggle.public", style: "Success" });
    const toggleRow = utilsLib.makeRow([hiddenButton, publicButton]);
    if (typeof payload === "string") {
      await commandContext.replyOrEditReply({ content: payload, components: [toggleRow] });
    } else {
      const existingComps = payload.components ?? [];
      await commandContext.replyOrEditReply({ ...payload, components: [...existingComps, toggleRow] });
    }
  };
  //[Remove Keep Hidden & Make Public from message payload]
  utilsLib.stripEphemeralToggle = (payload) => utilsLib.stripCompsFromPayload(payload, ["toggle.hidden", "toggle.public"]);
};
