jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

jest.mock("@react-native-community/netinfo", () => ({
  addEventListener: jest.fn().mockReturnValue(jest.fn()),
  fetch: jest.fn().mockResolvedValue({ isConnected: true, isInternetReachable: true }),
}));

jest.mock("react-native-webview", () => {
  const React = require("react");
  return React.forwardRef((props, ref) => React.createElement("WebView", { ...props, ref }));
});

jest.mock("react-native", () => {
  const React = require("react");
  const Component = (name) => {
    const comp = React.forwardRef((props, ref) =>
      React.createElement(name, { ...props, ref }, props.children)
    );
    comp.displayName = name;
    return comp;
  };
  return {
    Platform: { OS: "ios", select: (objs) => (objs ? objs.ios : undefined), Version: 33 },
    StyleSheet: {
      create: (styles) => styles,
      absoluteFill: {},
    },
    View: Component("View"),
    SafeAreaView: Component("SafeAreaView"),
    Modal: Component("Modal"),
    Text: Component("Text"),
    TouchableOpacity: Component("TouchableOpacity"),
    ScrollView: Component("ScrollView"),
    ActivityIndicator: Component("ActivityIndicator"),
    Image: Component("Image"),
    TextInput: Component("TextInput"),
    FlatList: Component("FlatList"),
    KeyboardAvoidingView: Component("KeyboardAvoidingView"),
    Animated: {
      View: Component("Animated.View"),
      Value: jest.fn().mockImplementation(() => ({
        setValue: jest.fn(),
        interpolate: jest.fn(),
      })),
      timing: jest.fn().mockReturnValue({ start: jest.fn(), stop: jest.fn() }),
      spring: jest.fn().mockReturnValue({ start: jest.fn(), stop: jest.fn() }),
      sequence: jest.fn().mockReturnValue({ start: jest.fn(), stop: jest.fn() }),
      loop: jest.fn().mockReturnValue({ start: jest.fn(), stop: jest.fn() }),
    },
    LayoutAnimation: {
      create: jest.fn().mockReturnValue({}),
      configureNext: jest.fn(),
      Types: { easeInEaseOut: "easeInEaseOut" },
      Properties: { opacity: "opacity" },
      Presets: { easeInEaseOut: {} },
    },
    UIManager: {},
    Linking: {
      openURL: jest.fn().mockResolvedValue(true),
      canOpenURL: jest.fn().mockResolvedValue(true),
    },
    // Note: Clipboard was removed from react-native core in RN 0.72+ and is
    // deliberately NOT mocked here so any accidental import fails immediately.
    PermissionsAndroid: {
      PERMISSIONS: {
        RECORD_AUDIO: "android.permission.RECORD_AUDIO",
        ACCESS_FINE_LOCATION: "android.permission.ACCESS_FINE_LOCATION",
        ACCESS_COARSE_LOCATION: "android.permission.ACCESS_COARSE_LOCATION",
        POST_NOTIFICATIONS: "android.permission.POST_NOTIFICATIONS",
      },
      check: jest.fn().mockResolvedValue(true),
      request: jest.fn().mockResolvedValue("granted"),
    },
    AppState: {
      currentState: "active",
      addEventListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
    },
  };
});
