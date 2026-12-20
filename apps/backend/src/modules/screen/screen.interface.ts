import { Types } from "mongoose";

export type ScreenSeatType = "PREMIUM" | "EXECUTIVE" | "NORMAL";

export interface IScreen {
  _id?: string;
  theater: Types.ObjectId;
  name: string;
  rows: {
    row: string;
    type: ScreenSeatType;
    seats: number;
  }[];
  status?: "ACTIVE" | "INACTIVE";
  scheduleRevision?: number;
  createdAt?: Date;
  updatedAt?: Date;
}
