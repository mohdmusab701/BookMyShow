import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

export const globalErrorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
    const requestedStatus = Number(err?.status || err?.statusCode);
    let statusCode =
        Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus <= 599
            ? requestedStatus
            : 500;
    let message = err instanceof Error ? err.message : "Something went wrong!";
    let errors: { 
        field?: string;
        message: string;
    }[] = [];

    // Zod Error Handling
    if (err instanceof ZodError) {
        statusCode = 400;
        message = "Validation Error";
        errors = err.issues.map((e) => ({
            field: e.path.join("."),
            message: e.message
        }));
    } else if (err?.name === "ValidationError" && err.errors) {
        statusCode = 400;
        message = "Validation Error";
        errors = Object.values(err.errors).map((validationError: any) => ({
            field: validationError.path,
            message: validationError.message,
        }));
    } else if (err?.name === "CastError") {
        statusCode = 400;
        message = "Invalid value";
        errors = [{ field: err.path, message: "Invalid value" }];
    } else if (err?.code === 11000) {
        statusCode = 409;
        message = "A record with this value already exists";
    }

    if (statusCode >= 500 && process.env.NODE_ENV === "production" && err?.expose !== true) {
        message = "Internal server error";
    }


    res.status(statusCode).json({
        success: false,
        message,
        errors
    })

};
