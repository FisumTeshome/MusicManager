import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import { designTokens, loginSchema } from "@music-manager/shared";
import { useAuth } from "../../src/contexts/AuthContext";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function LoginScreen() {
  const { login } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your credentials");
      return;
    }
    setLoading(true);
    try {
      await login(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={[styles.logo, { backgroundColor: colors.accent }]}>
          <Ionicons name="disc" size={28} color={colors.accentForeground} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>MusicManager</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Sign in to sync your library & player across devices.
        </Text>

        {error && (
          <View style={[styles.errorBox, { borderColor: colors.danger }]}>
            <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
          </View>
        )}

        <TextInput
          placeholder="Email"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={[
            styles.input,
            { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border },
          ]}
        />

        <TextInput
          placeholder="Password"
          placeholderTextColor={colors.textMuted}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          style={[
            styles.input,
            { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border },
          ]}
        />

        <Pressable
          onPress={onSubmit}
          disabled={loading}
          style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.accentForeground }]}>
            {loading ? "Signing in..." : "Sign in"}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            setEmail("demo@musicmanager.local");
            setPassword("DemoMusic123!");
          }}
          style={[styles.secondaryBtn, { borderColor: colors.border }]}
        >
          <Text style={{ color: colors.text, fontWeight: "600", fontSize: 13 }}>
            Fill Demo Credentials
          </Text>
        </Pressable>

        <Link href="/(auth)/register" style={[styles.link, { color: colors.accent }]}>
          New here? Create an account
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 20 },
  card: {
    borderRadius: designTokens.radius.xl,
    borderWidth: 1,
    padding: 24,
    gap: 12,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  title: { fontSize: 24, fontWeight: "800", textAlign: "center" },
  subtitle: { fontSize: 13, textAlign: "center", marginBottom: 8 },
  errorBox: { borderWidth: 1, borderRadius: 10, padding: 10 },
  input: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 15, fontWeight: "700" },
  secondaryBtn: {
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  link: { textAlign: "center", marginTop: 8, fontSize: 14, fontWeight: "600" },
});
