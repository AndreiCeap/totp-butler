# Records docs/demo.gif from one live run: vhs docs/demo.tape   (about 8 API calls, needs a filled-in .env)
Output docs/demo.gif
Set Shell bash
Set Width 1200
Set Height 675
Set FontSize 19
Set Theme "TokyoNight"
Set WindowBar ColorfulRight
Set Padding 20
Set TypingSpeed 25ms

Hide
Type "export PS1='[andrei]> ' && clear" Enter
Show
Type "# THREAT: give a bot your 2FA seed and it can make codes forever." Enter
Sleep 1s
Type "# DEFENSE: the seed stays in 1Claw. The bot asks an MCP server for 6 digits." Enter
Sleep 1s
Type "npm run -s demo" Enter
Wait@40s
Sleep 6s
Type "# RESULT: the login works, the code dies in 30 seconds, the bot never saw the seed." Enter
Sleep 5s
