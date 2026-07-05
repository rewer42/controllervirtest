import { PAIRING_CODE_LENGTH } from "@haptic/shared";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
import type { RootStackParamList } from "../navigation";
import {
  type ConnectionState,
  defaultServerUrl,
  socketService,
} from "../services/socketService";

type Props = NativeStackScreenProps<RootStackParamList, "Connect">;

export function ConnectScreen({ navigation }: Props) {
  const [serverUrl, setServerUrl] = useState(defaultServerUrl());
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("disconnected");

  useEffect(() => {
    const unsubState = socketService.onConnected((state) => {
      setConnectionState(state);
      if (state === "connected") {
        navigation.replace("Control", { code: code.trim().toUpperCase() });
      }
    });
    const unsubError = socketService.onError((message) => {
      setError(message);
    });
    return () => {
      unsubState();
      unsubError();
    };
  }, [code, navigation]);

  const connecting =
    connectionState === "connecting" || connectionState === "reconnecting";

  function onConnect() {
    setError(null);
    const trimmed = code.trim().toUpperCase();
    if (trimmed.length !== PAIRING_CODE_LENGTH) {
      setError(`Enter an ${PAIRING_CODE_LENGTH}-character pairing code`);
      return;
    }
    socketService.connect(serverUrl.trim(), trimmed);
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Text style={styles.title}>HAPTIC Control</Text>
      <Text style={styles.subtitle}>Connect to receiver room</Text>

      <Text style={styles.label}>Server URL</Text>
      <TextInput
        style={styles.input}
        value={serverUrl}
        onChangeText={setServerUrl}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="http://192.168.1.10:3001"
        placeholderTextColor="#6e7681"
      />

      <Text style={styles.label}>Pairing code</Text>
      <TextInput
        style={styles.input}
        value={code}
        onChangeText={(value) => setCode(value.toUpperCase())}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={PAIRING_CODE_LENGTH}
        placeholder="AB12CD34"
        placeholderTextColor="#6e7681"
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.button, connecting && styles.buttonDisabled]}
        onPress={onConnect}
        disabled={connecting}
      >
        {connecting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Connect</Text>
        )}
      </Pressable>

      <Text style={styles.hint}>
        Use the code shown on the receiver screen. On a physical device, set
        EXPO_PUBLIC_SERVER_URL to your PC/VPS LAN address.
      </Text>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0d1117",
    padding: 20,
    justifyContent: "center",
  },
  title: {
    color: "#e6edf3",
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 4,
  },
  subtitle: {
    color: "#8b949e",
    marginBottom: 24,
  },
  label: {
    color: "#8b949e",
    marginBottom: 6,
    fontSize: 13,
  },
  input: {
    backgroundColor: "#161b22",
    borderColor: "#30363d",
    borderWidth: 1,
    borderRadius: 10,
    color: "#e6edf3",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    fontSize: 16,
  },
  button: {
    backgroundColor: "#238636",
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  error: {
    color: "#f85149",
    marginBottom: 8,
  },
  hint: {
    color: "#6e7681",
    fontSize: 12,
    marginTop: 16,
    lineHeight: 18,
  },
});
