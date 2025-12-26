import React, { use, useEffect, useState } from "react";
import { View, TextInput, Button, Alert, StyleSheet } from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import * as Location from "expo-location";
import io from "socket.io-client";
import { SafeAreaView } from "react-native-safe-area-context";

type Role = "driver" | "passenger";
type User = {
  email: string;
  pass: string;
  role: Role;
};

type UserLocation = {
  latitude: number;
  longitude: number;
  role: Role;
};

const USERS: User[] = [
  { email: "driver@gmail.com", pass: "123", role: "driver" },
  { email: "pass@gmail.com", pass: "123", role: "passenger" },
];

const socket = io("http://192.168.1.8:4000", {
  transports: ["websocket"],
});

export default function index() {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [role, setRole] = useState<Role | null>(null);

  const [myLoc, setMyLoc] = useState<UserLocation | null>({
    latitude: 37.78825,
    longitude: -122.4324,
    role: role || "passenger",
  });
  const [others, setOthers] = useState<UserLocation[]>([]);

  const region: Region | undefined = myLoc
    ? {
        latitude: myLoc.latitude,
        longitude: myLoc.longitude,
        latitudeDelta: 1,
        longitudeDelta: 1,
      }
    : undefined;

  const logout = () => {
    setRole(null);
    setMyLoc(null);
    setOthers([]);
    socket.emit("logout");
  };

  const login = () => {
    const user = USERS.find((u) => u.email === email && u.pass === pass);
    if (!user) return Alert.alert("Wrong credentials");
    setRole(user.role);
  };

  useEffect(() => {
    if (!role) return;

    let locationSub: Location.LocationSubscription | null = null;

    const startTracking = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission denied");
        return;
      }

      socket.emit("join", role);

      locationSub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 3000,
          distanceInterval: 5,
        },

        (pos) => {
          const loc: UserLocation = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            role,
          };
          setMyLoc(loc);
          socket.emit("location-update", loc);
        }
      );
    };

    const handleReceive = (data: UserLocation) => {
      if (data.role !== role) {
        setOthers((olddata) => [
          ...olddata.filter((user) => user.role !== data.role),
          data,
        ]);
      }
    };

    socket.on("receive-location", handleReceive);
    startTracking();

    return () => {
      if (locationSub) locationSub.remove();
      socket.off("receive-location", handleReceive);
    };
  }, [role]);

  if (!role) {
    return (
      <View style={styles.loginBox}>
        <TextInput placeholder="Email" onChangeText={setEmail} />
        <TextInput
          placeholder="Password"
          secureTextEntry
          onChangeText={setPass}
        />
        <Button title="Login" onPress={login} />
      </View>
    );
  }

  if (!myLoc) {
    return (
      <SafeAreaView>
        <text>Loading...</text>
      </SafeAreaView>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      {/* 🔹 Top half – Map */}
      <MapView
        style={{ flex: 1 }}
        region={region}
        showsUserLocation={true}
        followsUserLocation={true}
      >
        <Marker coordinate={myLoc} title="Me" pinColor="blue" />
        {others.map((o, i) => (
          <Marker key={i} coordinate={o} title={o.role} pinColor="red" />
        ))}
      </MapView>

      {/* 🔹 Bottom half – Controls */}
      <View style={styles.bottomBox}>
        <Button title="Logout" onPress={logout} />
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  loginBox: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  bottomBox: {
    height: 80,
    justifyContent: "center",
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderColor: "#ddd",
  },
});
