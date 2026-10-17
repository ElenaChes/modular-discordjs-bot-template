module.exports = ({ utilsLib, commandsLib, runtimeLib: { wrapWithCatch } }) => {
  //[Inspect message]
  commandsLib.inspectMessage = wrapWithCatch(
    async function inspectMessage(interaction) {
      const message = interaction.targetMessage;
      const author = message.author;
      const member = await utilsLib.fetchMember(author.id, { interaction });

      const name = author.globalName || author.username;
      const thumbnail = member ? member.displayAvatarURL() : author.displayAvatarURL();
      const color = utilsLib.getMemberColor(member);

      const fields = [{ name: "ID", value: `\`${message.id}\`` || "`Unknown`" }];

      //[Message location]
      if (message.channel) fields.push({ name: "Channel", value: `<#${message.channelId}>`, inline: true });
      if (message.guild) fields.push({ name: "Server", value: message.guild.name, inline: true });
      fields.push({ name: "Pinned?", value: message.pinned ? "Yes" : "No", inline: true });

      //[Author]
      fields.push({ name: "Author", value: name, inline: true }, { name: "Author ID", value: `\`${author.id}\``, inline: true });

      //[Message content]
      if (message.content) {
        const contentLabel = utilsLib.endPlural("character", message.content.length);
        fields.push({ name: "Content", value: `Length: ${message.content.length} ${contentLabel}.` });
      }
      const embedLabel = utilsLib.endPlural("embed", message.embeds?.length);
      const compLabel = utilsLib.endPlural("component", message.components?.length);
      const attached = `${message.embeds?.length ?? 0} ${embedLabel}, ${message.components?.length ?? 0} ${compLabel}.`;
      fields.push({ name: "Attached", value: attached });

      if (message.reference?.messageId) {
        const ref = message.reference;
        const reply = `https://discord.com/channels/${message.guildId ?? "@me"}/${ref.channelId}/${ref.messageId}`;
        fields.push({ name: "Replying to", value: reply });
      }

      //[Message creation]
      if (message.createdAt) {
        const createdAt = utilsLib.unixFormat("describe", { timestamp: Math.floor(message.createdAt / 1000) });
        fields.push({ name: "Message created", value: createdAt });
      }
      if (message.editedAt) {
        const editedAt = utilsLib.unixFormat("describe", { timestamp: Math.floor(message.editedAt / 1000) });
        fields.push({ name: "Last edited", value: editedAt });
      }

      //[Reply]
      const embed = utilsLib.makeEmbed({ title: `Message by ${name}`, thumbnail, fields, color });
      const linkRow = utilsLib.makeLinkRow("Jump to message", message.url);
      await utilsLib.sendWithEphemeralToggle(interaction, { embeds: [embed], components: linkRow });
    },
    { errorMsg: "Couldn't inspect message.", fileName: __filename },
  );

  //[Inspect user] + Inspect msg user
  commandsLib.inspectUser = wrapWithCatch(
    async function inspectUser(interaction, { user, isWebhook } = {}) {
      user = user ?? interaction.targetUser;
      if (!user) return await interaction.reply("Something went wrong while grabbing the user.");
      const member = await utilsLib.fetchMember(user?.id, { interaction });

      const name = user.globalName || user.username;
      const imageOptions = { size: 1024, dynamic: true };
      const image = member ? member.displayAvatarURL(imageOptions) : user.displayAvatarURL(imageOptions);
      const thumbnail = member?.avatar ? user.displayAvatarURL() : null;
      const color = utilsLib.getMemberColor(member);

      const fields = [{ name: "ID", value: `\`${user.id}\`` || "`Unknown`" }];

      //[Username/display name]
      if (user.globalName) fields.push({ name: "Display Name", value: user.globalName, inline: true }); //regular user
      const discriminator = Number(user.discriminator) > 0 ? user.discriminator : null;
      const fullUsername = discriminator ? `${user.username}#${user.discriminator}` : user.username; //bot or user/webhook
      fields.push({ name: "Username", value: fullUsername, inline: true });

      //[Webhook]
      if (isWebhook) {
        fields.push({ name: "Webhook?", value: "Yes.", inline: true });
      }
      //[User/bot]
      else {
        if (user.bot) fields.push({ name: "Bot?", value: "Yes.", inline: true }); //bot

        //[Member info]
        if (!member) fields.push({ name: "Member?", value: "Not a member." });
        else {
          if (member.nickname) fields.push({ name: "Nickname", value: member.nickname });
          if (member.joinedTimestamp) {
            const joinedTimestamp = utilsLib.unixFormat("describe", { timestamp: Math.floor(member.joinedTimestamp / 1000) });
            fields.push({ name: "Joined on", value: joinedTimestamp });
          }
        }
        //[Account creation]
        if (user.createdAt) {
          const createdAt = utilsLib.unixFormat("describe", { timestamp: Math.floor(user.createdAt / 1000) });
          fields.push({ name: "Account created", value: createdAt });
        }
      }

      //[Reply]
      const embed = utilsLib.makeEmbed({ title: name, thumbnail, fields, image, color });
      await utilsLib.sendWithEphemeralToggle(interaction, { embeds: [embed] });
    },
    { errorMsg: "Couldn't inspect user.", fileName: __filename },
  );

  //[Inspect msg user]
  commandsLib.inspectMsgUser = wrapWithCatch(
    async function inspectMsgUser(interaction) {
      const message = interaction.targetMessage;
      const user = message.author;
      const isInteraction = Boolean(message.interaction || message.interactionMetadata);
      const isWebhook = message.webhookId ? !isInteraction : false; //only webhook if not an interaction reply
      await commandsLib.inspectUser(interaction, { user, isWebhook });
    },
    { errorMsg: "Couldn't inspect user.", fileName: __filename },
  );
};
