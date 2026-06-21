import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert, Animated, PermissionsAndroid, Platform,
  StyleSheet, Text, TouchableOpacity, View,
} from "react-native";

const SHIZUKU_PLAY = "https://play.google.com/store/apps/details?id=moe.shizuku.privileged.api";
type GateState = "loading" | "granted" | "shizuku_required" | "storage_required" | "shizuku_missing";

export default function ShizukuGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GateState>("loading");
  const [apiLevel, setApiLevel] = useState(0);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== "android") { setState("granted"); return; }
    check();
  }, []);

  useEffect(() => {
    if (state !== "loading")
      Animated.timing(fade, { toValue:1, duration:300, useNativeDriver:true }).start();
  }, [state]);

  const check = useCallback(async () => {
    const ver = typeof Platform.Version === "number"
      ? Platform.Version : parseInt(Platform.Version as string, 10);
    setApiLevel(ver);
    if (ver >= 30) {
      try {
        const ok = await Linking.canOpenURL("moe.shizuku.privileged.api://");
        setState(ok ? "granted" : "shizuku_required");
      } catch { setState("shizuku_missing"); }
    } else {
      try {
        const ok = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE
        );
        setState(ok ? "granted" : "storage_required");
      } catch { setState("storage_required"); }
    }
  }, []);

  const grantStorage = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const res = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
        PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
      ]);
      const ok =
        res[PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE] === "granted" &&
        res[PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE] === "granted";
      if (ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setState("granted");
      } else {
        Alert.alert("Permission Denied",
          "Storage permission is needed. Open Settings and grant it manually.", [
          { text:"Open Settings", onPress:() => Linking.openSettings() },
          { text:"Retry", onPress:() => grantStorage() },
        ]);
      }
    } catch { setState("storage_required"); }
  }, []);

  const openShizuku = useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try { await Linking.openURL("moe.shizuku.privileged.api://"); }
    catch { await Linking.openURL(SHIZUKU_PLAY); }
    setTimeout(check, 2500);
  }, [check]);

  if (state === "loading") {
    return (
      <View style={st.loading}>
        <Text style={st.loadTxt}>Loading KIU Code Editor...</Text>
      </View>
    );
  }

  if (state === "granted") return <>{children}</>;

  return (
    <Animated.View style={[st.gate, { opacity: fade }]}>
      <View style={st.card}>
        <View style={st.iconCircle}>
          <Feather name="shield" size={36} color="#58a6ff" />
        </View>
        <Text style={st.title}>Permission Required</Text>
        <Text style={st.sub}>KIU Code Editor</Text>

        {(state === "shizuku_required" || state === "shizuku_missing") && (
          <>
            <View style={[st.badge, { backgroundColor:"#f97316"+"22" }]}>
              <Text style={[st.badgeTxt, { color:"#f97316" }]}>
                Android {apiLevel}+ — Shizuku Required
              </Text>
            </View>
            <Text style={st.desc}>
              Android 11+ requires{" "}
              <Text style={st.hl}>Shizuku</Text> for full file access.
            </Text>
            <View style={st.steps}>
              <Text style={st.stepsLabel}>SETUP STEPS</Text>
              <Text style={st.step}>1️⃣  Install Shizuku from Play Store</Text>
              <Text style={st.step}>2️⃣  Open Shizuku → "Wireless Debugging"</Text>
              <Text style={st.step}>3️⃣  Come back here → tap "Launch Shizuku"</Text>
            </View>
            {state === "shizuku_missing" ? (
              <TouchableOpacity style={[st.btn, { backgroundColor:"#58a6ff" }]}
                onPress={() => Linking.openURL(SHIZUKU_PLAY)}>
                <Feather name="download" size={16} color="#fff" />
                <Text style={st.btnTxt}>Install Shizuku</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[st.btn, { backgroundColor:"#58a6ff" }]} onPress={openShizuku}>
                <Feather name="shield" size={16} color="#fff" />
                <Text style={st.btnTxt}>Launch Shizuku</Text>
              </TouchableOpacity>
            )}
          </>
        )}

        {state === "storage_required" && (
          <>
            <View style={[st.badge, { backgroundColor:"#22c55e"+"22" }]}>
              <Text style={[st.badgeTxt, { color:"#22c55e" }]}>
                Android {apiLevel} — Storage Permission
              </Text>
            </View>
            <Text style={st.desc}>
              Grant <Text style={st.hl}>storage access</Text> to read & write files.
            </Text>
            <TouchableOpacity style={[st.btn, { backgroundColor:"#22c55e" }]} onPress={grantStorage}>
              <Feather name="folder" size={16} color="#fff" />
              <Text style={st.btnTxt}>Grant Permission</Text>
            </TouchableOpacity>
          </>
        )}

        <TouchableOpacity style={st.retry} onPress={check}>
          <Feather name="refresh-cw" size={14} color="#8b949e" />
          <Text style={st.retryTxt}>Check Again</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  loading:{ flex:1, backgroundColor:"#0d1117", alignItems:"center", justifyContent:"center" },
  loadTxt:{ color:"#8b949e", fontSize:16, fontFamily:"Inter_400Regular" },
  gate:{ flex:1, backgroundColor:"#0d1117", alignItems:"center", justifyContent:"center", padding:24 },
  card:{ width:"100%", maxWidth:400, backgroundColor:"#161b22", borderRadius:16, borderWidth:1, borderColor:"#30363d", padding:28, alignItems:"center", gap:14 },
  iconCircle:{ width:72, height:72, borderRadius:36, backgroundColor:"#58a6ff22", alignItems:"center", justifyContent:"center", marginBottom:4 },
  title:{ fontSize:22, fontFamily:"Inter_700Bold", color:"#e6edf3", textAlign:"center" },
  sub:{ fontSize:13, color:"#8b949e", fontFamily:"Inter_400Regular" },
  badge:{ paddingHorizontal:12, paddingVertical:5, borderRadius:20 },
  badgeTxt:{ fontSize:12, fontFamily:"Inter_600SemiBold" },
  desc:{ fontSize:14, color:"#8b949e", fontFamily:"Inter_400Regular", textAlign:"center", lineHeight:22 },
  hl:{ color:"#58a6ff", fontFamily:"Inter_600SemiBold" },
  steps:{ backgroundColor:"#0d1117", borderRadius:10, borderWidth:1, borderColor:"#30363d", padding:14, width:"100%", gap:8 },
  stepsLabel:{ fontSize:10, color:"#8b949e", fontFamily:"Inter_600SemiBold", letterSpacing:1, marginBottom:2 },
  step:{ fontSize:13, color:"#c9d1d9", fontFamily:"Inter_400Regular", lineHeight:20 },
  btn:{ flexDirection:"row", alignItems:"center", gap:8, paddingHorizontal:28, paddingVertical:13, borderRadius:10, width:"100%", justifyContent:"center" },
  btnTxt:{ color:"#fff", fontSize:15, fontFamily:"Inter_700Bold" },
  retry:{ flexDirection:"row", alignItems:"center", gap:6, paddingVertical:8 },
  retryTxt:{ color:"#8b949e", fontSize:13, fontFamily:"Inter_400Regular" },
});
