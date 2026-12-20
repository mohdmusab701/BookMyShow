import { resolve } from "node:path";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { UserModel } from "../modules/user/user.model";
import { isValidEmail } from "../utils";

const promoteAdmin = async () => {
  dotenv.config({ path: resolve(__dirname, "../../../../.env") });
  const { config } = await import("../config/config");
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!email || !isValidEmail(email)) {
    throw new Error("Set ADMIN_EMAIL to the email address of an existing verified user");
  }

  await mongoose.connect(config.databaseReplicaSet);
  const user = await UserModel.findOne({ email });
  if (!user || !user.activateUser) {
    throw new Error("Complete OTP sign-in and account activation for this user before promotion");
  }
  if (user.status === "SUSPENDED") {
    throw new Error("A suspended account cannot be promoted");
  }

  if (user.role !== "admin") {
    user.role = "admin";
    await user.save();
    console.log(`Administrator access granted to ${email}`);
  } else {
    console.log(`${email} already has administrator access`);
  }
};

promoteAdmin()
  .catch((error: unknown) => {
    console.error("Could not promote administrator account", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      try {
        await mongoose.disconnect();
      } catch (error) {
        console.error("Could not close the MongoDB connection", error);
        process.exitCode = 1;
      }
    }
  });
