import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";

import { useColors } from "@/hooks/useColors";

type IconName = React.ComponentProps<typeof Feather>["name"];

export function Card({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={[
        {
          backgroundColor: c.card,
          borderRadius: 18,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
          padding: padded ? 16 : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Row({
  children,
  style,
  rtl = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  rtl?: boolean;
}) {
  return (
    <View
      style={[
        {
          flexDirection: rtl ? "row-reverse" : "row",
          alignItems: "center",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Pill({
  label,
  tone = "default",
  icon,
}: {
  label: string;
  tone?: "default" | "success" | "warning" | "danger" | "info" | "muted";
  icon?: IconName;
}) {
  const c = useColors();
  const map: Record<string, { bg: string; fg: string }> = {
    default: { bg: c.accent, fg: c.accentForeground },
    success: { bg: "rgba(14,164,122,0.12)", fg: c.primary },
    warning: { bg: "rgba(245,158,11,0.14)", fg: c.warning },
    danger: { bg: "rgba(229,62,62,0.12)", fg: c.destructive },
    info: { bg: "rgba(59,130,246,0.14)", fg: c.info },
    muted: { bg: c.muted, fg: c.mutedForeground },
  };
  const { bg, fg } = map[tone];
  return (
    <View
      style={{
        backgroundColor: bg,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        alignSelf: "flex-start",
      }}
    >
      {icon ? <Feather name={icon} size={11} color={fg} /> : null}
      <Text style={{ color: fg, fontSize: 11, fontWeight: "600" }}>
        {label}
      </Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = "primary",
  icon,
  loading,
  disabled,
  style,
  size = "md",
}: {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: "sm" | "md" | "lg";
}) {
  const c = useColors();
  const bg =
    variant === "primary"
      ? c.primary
      : variant === "danger"
      ? c.destructive
      : variant === "secondary"
      ? c.secondary
      : "transparent";
  const fg =
    variant === "primary"
      ? c.primaryForeground
      : variant === "danger"
      ? c.destructiveForeground
      : variant === "secondary"
      ? c.secondaryForeground
      : c.primary;
  const heights = { sm: 36, md: 46, lg: 54 };
  return (
    <Pressable
      onPress={() => {
        if (disabled || loading) return;
        if (Platform.OS !== "web") {
          Haptics.selectionAsync().catch(() => {});
        }
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          height: heights[size],
          paddingHorizontal: 18,
          borderRadius: 999,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          borderWidth: variant === "ghost" ? 1 : 0,
          borderColor: variant === "ghost" ? c.border : "transparent",
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon ? <Feather name={icon} size={16} color={fg} /> : null}
          <Text style={{ color: fg, fontWeight: "700", fontSize: 14 }}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  size = 40,
  bg,
}: {
  icon: IconName;
  onPress?: () => void;
  color?: string;
  size?: number;
  bg?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => {
        if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bg ?? c.secondary,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Feather name={icon} size={size * 0.45} color={color ?? c.foreground} />
    </Pressable>
  );
}

export function Input({
  label,
  rtl,
  containerStyle,
  ...props
}: TextInputProps & {
  label?: string;
  rtl?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <Text
          style={{
            color: c.mutedForeground,
            fontSize: 12,
            fontWeight: "600",
            textAlign: rtl ? "right" : "left",
          }}
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={c.mutedForeground}
        {...props}
        style={[
          {
            backgroundColor: c.muted,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: Platform.OS === "ios" ? 14 : 10,
            color: c.foreground,
            fontSize: 15,
            textAlign: rtl ? "right" : "left",
            writingDirection: rtl ? "rtl" : "ltr",
          },
          props.style,
        ]}
      />
    </View>
  );
}

export function SectionLabel({
  children,
  rtl,
  style,
}: {
  children: React.ReactNode;
  rtl?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  return (
    <Text
      style={[
        {
          color: c.mutedForeground,
          fontSize: 12,
          fontWeight: "700",
          letterSpacing: 0.6,
          textTransform: "uppercase",
          marginBottom: 8,
          textAlign: rtl ? "right" : "left",
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  subtitle,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
}) {
  const c = useColors();
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 60,
        gap: 8,
      }}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: c.muted,
        }}
      >
        <Feather name={icon} size={26} color={c.mutedForeground} />
      </View>
      <Text style={{ color: c.foreground, fontWeight: "700", fontSize: 16 }}>
        {title}
      </Text>
      {subtitle ? (
        <Text
          style={{
            color: c.mutedForeground,
            fontSize: 13,
            textAlign: "center",
            paddingHorizontal: 32,
          }}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: selected ? c.primary : c.muted,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text
        style={{
          color: selected ? c.primaryForeground : c.foreground,
          fontWeight: "600",
          fontSize: 13,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, "success" | "warning" | "danger" | "muted" | "info"> = {
    paid: "success",
    partial: "warning",
    unpaid: "danger",
    draft: "muted",
    void: "muted",
  };
  const tone = map[status] ?? "default";
  return (
    <Pill
      label={status.charAt(0).toUpperCase() + status.slice(1)}
      tone={tone as "success"}
    />
  );
}
