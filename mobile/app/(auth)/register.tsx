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
import { Link } from "expo-router";
import { designTokens, registerSchema } from "@music-manager/shared";
import { useAuth } from "../../src/contexts/AuthContext";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function RegisterScreen() {
  const { register } = useAuth();
  const { colors } = useTheme();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setError(null);
    const parsed = registerSchema.safeParse({ displayName, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please review your inputs");
      return;
    }
    setLoading(true);
    try {
      await register(parsed.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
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
        <Text style={[styles.title, { color: colors.text }]}>Create Account</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Upload tracks by flavour and play seamlessly anywhere.
        </Text>

        {error && (
          <View style={[styles.errorBox, { borderColor: colors.danger }]}>
            <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
          </View>
        )}

        <TextInput
          placeholder="Display Name"
          placeholderTextColor={colors.textMuted}
          value={displayName}
          onChangeText={setDisplayName}
          style={[
            styles.input,
            { backgroundColor: colors.surfaceElevated, color: colors.text, borderColor: colors.border },
          ]}
        />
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
          placeholder="Password (8+ characters)"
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
            {loading ? "Creating..." : "Create Account"}
          </Text>
        </Pressable>

        <Link href="/(auth)/login" style={[styles.link, { color: colors.accent }]}>
          Already have an account? Sign in
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center", padding: 20 },
  card: { borderRadius: designTokens.radius.xl, borderWidth: 1, padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: "800", textAlign: "center" },
  subtitle: { fontSize: 13, textAlign: "center", marginBottom: 8 },
  errorBox: { borderWidth: 1, borderRadius: 10, padding: 10 },
  input: { height: 46, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  primaryBtn: {
    height: 48,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { fontSize: 15, fontWeight: "700" },
  link: { textAlign: "center", marginTop: 8, fontSize: 14, fontWeight: "600" },
});
