const { 
    Client, 
    GatewayIntentBits, 
    REST, 
    Routes, 
    SlashCommandBuilder, 
    EmbedBuilder 
} = require('discord.js');
const express = require('express');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.send('✅ Discord Bot is Online and Running 24/7!');
});

app.listen(PORT, () => {
    console.log(`🌐 웹 서버가 포트 ${PORT}에서 작동 중입니다. (Render 상시가동용)`);
});

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ]
});

const accountDatabase = new Map();

const commands = [
    new SlashCommandBuilder()
        .setName('뽑기')
        .setDescription('최소값과 최대값 사이의 숫자를 랜덤으로 뽑습니다.')
        .addIntegerOption(option => option.setName('최소값').setDescription('시작할 최소 숫자').setRequired(true))
        .addIntegerOption(option => option.setName('최대값').setDescription('끝날 최대 숫자').setRequired(true)),
    
    new SlashCommandBuilder()
        .setName('나누기')
        .setDescription('나눌 수와 나누는 수를 계산합니다.')
        .addNumberOption(option => option.setName('나눌수').setDescription('분자').setRequired(true))
        .addNumberOption(option => option.setName('나누는수').setDescription('분모').setRequired(true)),

    new SlashCommandBuilder()
        .setName('계좌등록')
        .setDescription('자신의 계좌 정보를 등록하거나 수정합니다.')
        .addStringOption(option => option.setName('은행명').setDescription('예: 국민은행').setRequired(true))
        .addStringOption(option => option.setName('계좌번호').setDescription('예: 123456-78-123456').setRequired(true))
        .addStringOption(option => option.setName('예금주').setDescription('예: 홍길동').setRequired(true)),

    new SlashCommandBuilder()
        .setName('계좌')
        .setDescription('등록된 계좌 정보를 조회합니다.')
].map(command => command.toJSON());

const TOKEN = process.env.DISCORD_TOKEN; 
const CLIENT_ID = process.env.CLIENT_ID; 

client.once('ready', async () => {
    console.log(`🤖 봇 로그인 완료: ${client.user.tag}`);
    if (!TOKEN || !CLIENT_ID) {
        console.error("❌ 에러: DISCORD_TOKEN 또는 CLIENT_ID 환경 변수가 설정되지 않았습니다!");
        return;
    }
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
        console.log('🔄 슬래시 명령어 등록 중...');
        await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
        console.log('✅ 슬래시 명령어 등록 완료!');
    } catch (error) {
        console.error(error);
    }
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;
    const { commandName, options, user } = interaction;

    if (commandName === '뽑기') {
        const min = options.getInteger('최소값');
        const max = options.getInteger('최대값');
        if (min > max) return interaction.reply({ content: '❌ 최소값이 최대값보다 클 수 없습니다.', ephemeral: true });
        const result = Math.floor(Math.random() * (max - min + 1)) + min;
        return interaction.reply({ content: `🎲 **랜덤 결과**\n\n# ${result}\n\n위와 같이 ${min}~${max} 사이 숫자 중 랜덤으로 선택` });
    }

    if (commandName === '나누기') {
        const num1 = options.getNumber('나눌수');
        const num2 = options.getNumber('나누는수');
        if (num2 === 0) return interaction.reply({ content: '❌ 0으로 나눌 수 없습니다.', ephemeral: true });
        const result = num1 / num2;
        const formattedResult = Number.isInteger(result) ? result : parseFloat(result.toFixed(5));
        return interaction.reply({ content: `📊 **계산 결과**\n\n# ${formattedResult}\n\n(${num1} ÷ ${num2})` });
    }

    if (commandName === '계좌등록') {
        const bank = options.getString('은행명');
        const number = options.getString('계좌번호');
        const name = options.getString('예금주');
        accountDatabase.set(user.id, { bank, number, name });
        return interaction.reply({ content: `✅ 계좌 정보가 등록(수정)되었습니다.\n\n**${bank}** / \`${number}\` / **${name}**`, ephemeral: true });
    }

    if (commandName === '계좌') {
        const account = accountDatabase.get(user.id);
        if (!account) return interaction.reply({ content: '❌ 등록된 계좌 정보가 없습니다. `/계좌등록`으로 먼저 등록해주세요.', ephemeral: true });
        const responseMessage = 
            `━━━━━━━━━━━━\n\n` +
            `💳 **등록 계좌**\n\n` +
            `# ${account.bank}\n` +
            `# \`${account.number}\`\n` +
            `# ${account.name}\n\n` +
            `━━━━━━━━━━━━\n` +
            `*💡 계좌번호(회색 바탕 박스)를 길게 누르거나 터치하면 복사가 됩니다.*`;
        return interaction.reply({ content: responseMessage });
    }
});

client.on('messageCreate', async message => {
    if (message.author.bot) return;
    const prefixRegex = /^(.+?)아\s+<@!?(\d+)>\s+(.+)$/;
    const match = message.content.match(prefixRegex);
    if (match) {
        const targetUserId = match[2];
        const reason = match[3];
        try {
            const targetUser = await client.users.fetch(targetUserId);
            if (!targetUser) return;
            const deathNoteEmbed = new EmbedBuilder()
                .setTitle('💀 떡캣노트 사망 통지서')
                .setColor('#FF0000')
                .setDescription('떡캣노트에 이름이 기록되었습니다.')
                .addFields(
                    { name: '사유', value: reason, inline: false },
                    { name: '기록자', value: message.author.displayName || message.author.username, inline: true },
                    { name: '서버', value: message.guild ? message.guild.name : '개인 DM', inline: true }
                )
                .setFooter({ text: '⚠️ 실제 서버 제재는 적용되지 않는 장난용 기능입니다.' })
                .setTimestamp();
            await targetUser.send({ embeds: [deathNoteEmbed] });
            await message.reply({ content: `✅ ${targetUser.username}님에게 사망 통지서 DM을 발송했습니다.` });
        } catch (error) {
            console.error(error);
            await message.reply({ content: '❌ 대상 유저가 DM 수신을 거부했거나 오류가 발생했습니다.' });
        }
    }
});

client.login("MTUxNzUxNzc1NDI3Njc3NDAzOA.GlmoJc.EYelLDh-B2GKRWLL-IyHPzQ3gALLBvDDdqEYbs");
