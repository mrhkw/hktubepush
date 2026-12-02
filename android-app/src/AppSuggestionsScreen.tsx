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
