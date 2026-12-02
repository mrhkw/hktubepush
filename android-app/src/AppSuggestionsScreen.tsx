import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

type AppTask = { title: string; prompt: string; mode: "API" | "Accessibility" | "Manual approval" };
type AppEntry = { id: string; name: string; icon: string; color: string; category: string; description: string; tasks: AppTask[] };
const KEY = "salman-agent:app-instructions:v1";
const app = (id: string, name: string, icon: string, color: string, category: string, description: string, tasks: AppTask[]): AppEntry => ({ id, name, icon, color, category, description, tasks });
const A = (title: string, prompt: string, mode: AppTask["mode"] = "Accessibility"): AppTask => ({ title, prompt, mode });
export const APP_DIRECTORY: AppEntry[] = [
 app("youtube","YouTube","▶","#ff3333","Video & Media","Channel, videos, playlists and creator workflows",[
  A("Inspect current channel","Open YouTube. Inspect the signed-in account and current channel, then report the visible channel name and available options."),
  A("Prepare a new channel","Guide me through creating a YouTube channel. Check the signed-in account first, prepare channel details for review, and stop before final submission.", "Manual approval"),
  A("Find a video","Search YouTube for the topic I provide and summarize relevant results. Do not subscribe, comment or publish."),
  A("Upload a video","Prepare a video upload in YouTube Studio. Ask me to review title, audience and visibility, and stop before publishing.", "Manual approval")
 ]),
 app("gmail","Gmail","✉","#e84b43","Communication","Search and organize mail using least-privilege Google access",[
  A("Find an email","Find Gmail messages matching my search and summarize relevant threads.", "API"),
  A("Draft a reply","Prepare a reply to the selected email. Do not send it without my explicit confirmation.", "Manual approval"),
  A("Summarize inbox","Summarize recent important emails and list action items.", "API")
 ]),
 app("chrome","Chrome","🌐","#4285f4","Browser","Navigate websites and inspect pages",[
  A("Open a website","Open the website I specify in Chrome and report the visible page title and key content."),
  A("Research a topic","Research the topic in browser tabs, compare trustworthy sources and summarize with links.")
 ]),
 app("whatsapp","WhatsApp","◉","#25d366","Communication","Prepare chats and messages with user review",[
  A("Find a conversation","Open WhatsApp and find the conversation I name. Do not send anything."),
  A("Prepare a message","Prepare a message for the contact I specify and stop for my review before sending.", "Manual approval")
 ]),
 app("instagram","Instagram","◎","#d94691","Social","Review profile and prepare content",[
  A("Inspect my profile","Open Instagram and summarize the profile currently signed in."),
  A("Prepare a post","Help prepare a caption and media selection. Stop before sharing or publishing.", "Manual approval")
 ]),
 app("drive","Google Drive","▣","#2c9b67","Files & Storage","Find and review files with read-only Google Drive scope",[
  A("Find a file","Search my Google Drive for the file I describe and list matching names.", "API"),
  A("Summarize a document","Open and summarize the selected Drive document if read access is authorized.", "API")
 ]),
 app("maps","Google Maps","⌖","#36a269","Travel","Search places and inspect routes",[
  A("Find a place","Search Google Maps for the place or service I describe."),
  A("Plan a route","Open Maps and prepare a route between the locations I provide.")
 ]),
 app("calendar","Google Calendar","▦","#4285f4","Productivity","Review schedule and prepare events",[
  A("Review my day","Summarize today's calendar events if calendar access is connected.", "API"),
  A("Prepare an event","Prepare a calendar event with title, time and attendees for my review. Do not save without confirmation.", "Manual approval")
 ]),
 app("github","GitHub","GH","#24292f","Developer","Browse repositories and review changes",[
  A("Open a repository","Open GitHub and help me inspect the repository I name. Do not change or publish anything."),
  A("Review a pull request","Open the pull request I name and summarize the visible changes. Stop before merging.", "Manual approval")
 ]),
 app("chatgpt","ChatGPT","AI","#10a37f","AI","Open the installed app for a user-approved task",[
  A("Open ChatGPT","Open ChatGPT. I will provide the prompt and review the result before any sensitive action."),
 ]),
 app("gemini","Gemini","G","#4285f4","AI","Open the installed Gemini app with permission",[
  A("Open Gemini","Open Gemini and prepare the task I describe. Do not send or publish without my review."),
 ]),
 app("spotify","Spotify","S","#1ed760","Media","Open music and playlist workflows",[
  A("Find music","Open Spotify and find the artist, album or playlist I name."),
 ]),
 app("slack","Slack","#","#4a154b","Work","Prepare workspace searches and messages",[
  A("Find a message","Open Slack and find the conversation I name. Do not send anything."),
  A("Prepare a message","Prepare a Slack message for review and stop before sending.", "Manual approval")
 ]),
 app("settings","Android Settings","⚙","#8190a8","Device","Permission-aware Android settings workflows",[
  A("Check permissions","Open Android Settings and help me inspect the permission state. Do not change settings without approval."),
  A("Open accessibility","Open Android Accessibility settings and explain how to enable the Salman service.")
 ]),

 app("tiktok","TikTok","♪","#111111","Video & Media","Short-form video discovery and creator tasks",[
  A("Find a topic","Open TikTok and search for the topic I provide. Summarize visible results without following or interacting."),
  A("Prepare a video","Help prepare a short-video caption and posting checklist. Stop before publishing.","Manual approval")
 ]),
 app("facebook","Facebook","f","#1877f2","Social","Profile, pages, groups and feed review",[
  A("Review a page","Open Facebook and inspect the page I name. Report visible information only."),
  A("Prepare a post","Draft a post for my review and stop before publishing.","Manual approval")
 ]),
 app("messenger","Messenger","ϟ","#168aff","Communication","Message preparation and conversation lookup",[
  A("Find a chat","Open Messenger and find the conversation I name. Do not send a message."),
  A("Prepare a reply","Draft a reply for my review. Stop before sending.","Manual approval")
 ]),
 app("x","X","𝕏","#111111","Social","Public posts and profile research",[
  A("Search a topic","Open X and search the topic I provide. Summarize public posts and visible context."),
  A("Draft a post","Prepare a short post for my review. Do not publish.","Manual approval")
 ]),
 app("linkedin","LinkedIn","in","#0a66c2","Work","Professional profile and networking tasks",[
  A("Review my profile","Open LinkedIn and summarize the visible profile sections."),
  A("Draft a message","Prepare a professional message for review. Do not send.","Manual approval")
 ]),
 app("reddit","Reddit","r","#ff4500","Social","Community discussions and topic research",[
  A("Research discussions","Search Reddit for discussions about the topic I provide and summarize recurring opinions."),
  A("Find a community","Find relevant communities for the subject I name. Do not join or post.")
 ]),
 app("pinterest","Pinterest","P","#bd081c","Design","Visual discovery and inspiration boards",[
  A("Find inspiration","Search Pinterest for visual references for the project I describe."),
  A("Organize ideas","Help organize the visible ideas into a board plan. Do not save or publish without review.")
 ]),
 app("snapchat","Snapchat","👻","#fffc00","Social","Review stories and prepare content",[
  A("Open a conversation","Open Snapchat and locate the conversation I name. Do not send anything."),
  A("Prepare a story","Help plan a story caption and sequence. Stop before sharing.","Manual approval")
 ]),
 app("telegram","Telegram","➤","#229ed9","Communication","Chats, channels and message preparation",[
  A("Find a chat","Open Telegram and find the chat or channel I name. Do not send anything."),
  A("Draft a message","Prepare a message for my review. Stop before sending.","Manual approval")
 ]),
 app("discord","Discord","◉","#5865f2","Communication","Servers, channels and message preparation",[
  A("Find a channel","Open Discord and locate the server and channel I name."),
  A("Prepare a message","Draft a message for review and stop before sending.","Manual approval")
 ]),
 app("outlook","Microsoft Outlook","O","#0877d1","Productivity","Mail and calendar review",[
  A("Find an email","Open Outlook and find the email I describe. Summarize it without replying."),
  A("Draft a reply","Prepare a reply and stop for my confirmation before sending.","Manual approval")
 ]),
 app("onedrive","OneDrive","☁","#1473e6","Files & Storage","Cloud file discovery and review",[
  A("Find a document","Open OneDrive and locate the file I describe. Do not move or delete files."),
  A("Review a folder","Summarize visible file names and types in the folder I choose.")
 ]),
 app("teams","Microsoft Teams","T","#6264a7","Work","Meetings, chats and collaboration",[
  A("Review a chat","Open Teams and summarize the conversation I name. Do not send messages."),
  A("Prepare a meeting","Prepare meeting details for review. Do not send invitations.","Manual approval")
 ]),
 app("zoom","Zoom","Z","#2d8cff","Work","Meeting preparation and schedule review",[
  A("Prepare a meeting","Prepare a meeting title and agenda for review. Stop before inviting participants.","Manual approval"),
  A("Open a meeting","Open the meeting link I provide and wait for my confirmation before joining.")
 ]),
 app("notion","Notion","N","#111111","Productivity","Notes, knowledge bases and project planning",[
  A("Find a page","Open Notion and find the page I describe."),
  A("Draft a project page","Prepare a page outline for my review. Do not publish or share it.","Manual approval")
 ]),
 app("trello","Trello","▰","#0052cc","Productivity","Boards, cards and task organization",[
  A("Review a board","Open Trello and summarize the board and cards I name."),
  A("Prepare a card","Draft a task card with title, description and checklist for review.","Manual approval")
 ]),
 app("asana","Asana","A","#f06a6a","Productivity","Project and task tracking",[
  A("Review a project","Open Asana and summarize the project tasks visible to me."),
  A("Prepare a task","Prepare task details for review. Do not assign or create it without confirmation.","Manual approval")
 ]),
 app("todoist","Todoist","✓","#e44332","Productivity","Personal task planning and lists",[
  A("Review tasks","Open Todoist and summarize my visible tasks."),
  A("Prepare a task list","Draft a task list and let me review it before adding anything.","Manual approval")
 ]),
 app("dropbox","Dropbox","◇","#0061ff","Files & Storage","Cloud file discovery and organization",[
  A("Find a file","Open Dropbox and locate the file I describe. Do not share or delete it."),
  A("Review a folder","Summarize visible folder contents.")
 ]),
 app("onenote","Microsoft OneNote","N","#8034a9","Productivity","Notes and study organization",[
  A("Find a note","Open OneNote and locate the note I describe."),
  A("Prepare study notes","Draft structured study notes for my review.")
 ]),
 app("gitlab","GitLab","◆","#fc6d26","Developer","Repositories, merge requests and CI review",[
  A("Review a project","Open GitLab and inspect the project I name without changing files."),
  A("Review a merge request","Summarize the visible merge request changes. Do not merge.","Manual approval")
 ]),
 app("bitbucket","Bitbucket","B","#2684ff","Developer","Repository and pull request review",[
  A("Inspect a repository","Open Bitbucket and inspect the repository I name."),
  A("Review a pull request","Summarize the pull request and stop before merging.","Manual approval")
 ]),
 app("vercel","Vercel","▲","#111111","Developer","Deployments and project status",[
  A("Review deployments","Open Vercel and summarize recent deployments for my project."),
  A("Inspect a build","Open the deployment build details and identify errors. Do not change production.")
 ]),
 app("supabase","Supabase","⚡","#3ecf8e","Developer","Database, auth and project dashboard review",[
  A("Review a project","Open Supabase and inspect the project overview and service status."),
  A("Review database changes","Inspect the migration or SQL I specify. Do not execute destructive queries.","Manual approval")
 ]),
 app("figma","Figma","F","#a259ff","Design","Design files, prototypes and review",[
  A("Find a design","Open Figma and locate the design file I describe."),
  A("Review a prototype","Inspect the visible prototype and summarize its screens.")
 ]),
 app("canva","Canva","C","#7d2ae8","Design","Graphics, presentations and social content",[
  A("Find a design","Open Canva and locate the design I describe."),
  A("Prepare a design","Help plan a design layout and content. Stop before sharing or publishing.","Manual approval")
 ]),
 app("netflix","Netflix","N","#e50914","Video & Media","Browse entertainment and watchlists",[
  A("Find a title","Open Netflix and search for the title or genre I name."),
  A("Review my list","Open my list and summarize visible saved titles.")
 ]),
 app("twitch","Twitch","▣","#9146ff","Video & Media","Streams and creator channel discovery",[
  A("Find a stream","Open Twitch and search for the game or creator I name."),
  A("Review a channel","Summarize the public channel information currently visible.")
 ]),
 app("prime-video","Prime Video","▶","#00a8e1","Video & Media","Video catalog and watchlist discovery",[
  A("Find a title","Open Prime Video and search for the title or genre I name."),
  A("Review watchlist","Summarize the visible items in my watchlist.")
 ]),
 app("daraz","Daraz","D","#f85606","Shopping","Product search and order-status review",[
  A("Find a product","Open Daraz and search for the product I describe. Do not purchase."),
  A("Review an order","Open my orders and summarize the status. Do not cancel or confirm anything.","Manual approval")
 ]),
 app("amazon","Amazon","a","#ff9900","Shopping","Product discovery and order review",[
  A("Find a product","Open Amazon and search for the product I describe. Compare visible product details without purchasing."),
  A("Review an order","Open my orders and summarize the status. Do not place or cancel an order.","Manual approval")
 ]),
 app("microsoft-copilot","Microsoft Copilot","✦","#1683d8","AI","Open the installed Copilot app for a user-directed task",[
  A("Open Copilot","Open Microsoft Copilot and prepare the task I describe. I will review before sending.")
 ]),
 app("perplexity","Perplexity","P","#20b8cd","AI","AI-powered search and research",[
  A("Research a question","Open Perplexity and research the question I provide. Verify important claims independently.")
 ]),
 app("claude","Claude","✳","#d97757","AI","Open the installed Claude app for a user-directed task",[
  A("Open Claude","Open Claude and prepare the prompt I provide. I will review before sending.")
 ])

];
const categories = ["All", ...Array.from(new Set(APP_DIRECTORY.map(item => item.category)))];
const styles = StyleSheet.create({
 root:{flex:1}, header:{paddingTop:12,paddingBottom:10,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
 title:{color:"#f4f7ff",fontSize:23,fontWeight:"900"}, muted:{color:"#94a8c7",fontSize:12,lineHeight:17},
 search:{backgroundColor:"#111a2e",borderRadius:13,padding:13,color:"#f4f7ff",marginVertical:9},
 row:{flexDirection:"row",gap:7,flexWrap:"wrap"}, chip:{borderWidth:1,borderColor:"#2a3b5d",borderRadius:18,paddingHorizontal:11,paddingVertical:8}, chipActive:{borderColor:"#67e8f9",backgroundColor:"#164151"}, chipText:{color:"#f4f7ff",fontSize:11},
 card:{backgroundColor:"#111a2e",borderWidth:1,borderColor:"#263b5c",borderRadius:17,padding:11,marginTop:9,gap:5},
 appRow:{flexDirection:"row",alignItems:"center",gap:11}, logo:{width:44,height:44,borderRadius:14,alignItems:"center",justifyContent:"center"}, logoText:{fontSize:23,color:"white",fontWeight:"900"},
 appName:{color:"#f4f7ff",fontSize:15,fontWeight:"800"}, task:{backgroundColor:"#172440",borderRadius:12,padding:11,marginTop:8,gap:5}, taskTitle:{color:"#f4f7ff",fontWeight:"800",fontSize:13}, taskMode:{color:"#67e8f9",fontSize:9,fontWeight:"900"}, button:{backgroundColor:"#2563eb",borderRadius:10,padding:11,alignItems:"center",marginTop:6}, buttonText:{color:"white",fontWeight:"800",fontSize:12},
 section:{color:"#67e8f9",fontSize:13,fontWeight:"900",marginTop:12}, input:{backgroundColor:"#080d1c",color:"#f4f7ff",padding:11,borderRadius:10,minHeight:75,textAlignVertical:"top"}, empty:{color:"#94a8c7",textAlign:"center",padding:25}
});
export default function AppSuggestionsScreen({onBack,onChoose}:{onBack:()=>void;onChoose:(prompt:string)=>void}) {
 const [query,setQuery]=useState(""); const [category,setCategory]=useState("All"); const [selected,setSelected]=useState<string|null>(null);
 const [instructions,setInstructions]=useState<Record<string,string>>({});
 const [draft,setDraft]=useState("");
 useEffect(()=>{void AsyncStorage.getItem(KEY).then(raw=>{if(raw){try{setInstructions(JSON.parse(raw) as Record<string,string>)}catch{setInstructions({})}}})},[]);
 const filtered=useMemo(()=>APP_DIRECTORY.filter(item=>(category==="All"||item.category===category)&&(!query.trim()||`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(query.trim().toLowerCase()))),[query,category]);
 const choose=(id:string)=>{setSelected(id);setDraft(instructions[id]??"")};
 const save=async()=>{if(!selected)return;const next={...instructions,[selected]:draft.trim().slice(0,2000)};setInstructions(next);await AsyncStorage.setItem(KEY,JSON.stringify(next));Alert.alert("Saved","App-specific instructions saved on this device.");};
 return <ScrollView style={styles.root} contentContainerStyle={{paddingBottom:30}} keyboardShouldPersistTaps="handled">
  <View style={styles.header}><View style={{flexDirection:"row",alignItems:"center",gap:10}}><Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to chat"><Text style={{color:"#67e8f9",fontSize:24}}>‹</Text></Pressable><View><Text style={styles.title}>App Suggestions</Text><Text style={styles.muted}>App-specific workflows and ready-to-edit actions</Text></View></View><Text style={{color:"#67e8f9",fontWeight:"900"}}>✦ AI</Text></View>
  <TextInput style={styles.search} value={query} onChangeText={setQuery} placeholder="Search apps and services..." placeholderTextColor="#94a8c7" autoCapitalize="none"/>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>{categories.map(item=><Pressable key={item} style={[styles.chip,category===item&&styles.chipActive]} onPress={()=>setCategory(item)}><Text style={styles.chipText}>{item}</Text></Pressable>)}</ScrollView>
  {filtered.map(item=><View key={item.id} style={styles.card}>
   <Pressable style={styles.appRow} onPress={()=>choose(item.id)}><View style={[styles.logo,{backgroundColor:item.color}]}><Text style={styles.logoText}>{item.icon}</Text></View><View style={{flex:1}}><Text style={styles.appName}>{item.name}</Text><Text style={styles.muted}>{item.category} · {item.description}</Text></View><Text style={{color:"#67e8f9"}}>{selected===item.id?"−":"＋"}</Text></Pressable>
   {selected===item.id&&<><Text style={styles.section}>APP-SPECIFIC TASKS</Text>{item.tasks.map(task=><View key={task.title} style={styles.task}><Text style={styles.taskTitle}>{task.title}</Text><Text style={styles.taskMode}>{task.mode.toUpperCase()} · ACTION NOT RUN</Text><Pressable style={styles.button} onPress={()=>onChoose(`${task.prompt}${instructions[item.id]||draft? `\\n\\nMy instructions for ${item.name}: ${instructions[item.id]||draft}`:""}`)}><Text style={styles.buttonText}>Use this task</Text></Pressable></View>)}
   <Text style={styles.section}>CUSTOM INSTRUCTIONS FOR {item.name.toUpperCase()}</Text><TextInput style={styles.input} multiline maxLength={2000} value={draft} onChangeText={setDraft} placeholder="Instructions applied only to this app's task prompts..." placeholderTextColor="#94a8c7"/><Pressable style={styles.button} onPress={()=>void save()}><Text style={styles.buttonText}>Save app instructions</Text></Pressable>
   </>}
  </View>)}
  {filtered.length===0&&<Text style={styles.empty}>No matching apps.</Text>}
  <Text style={styles.muted}>These are task starters, not proof an app is installed or connected. Accessibility tasks require Android permission; API tasks require the official connector. Sensitive actions always require your review.</Text>
 </ScrollView>;
}
