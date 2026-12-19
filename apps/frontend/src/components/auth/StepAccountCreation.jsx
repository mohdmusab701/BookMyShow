import { useState } from "react";
import { useAuth } from "../../context/AuthContext";

const StepAccountCreation = () => {

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const { activateUserRequest, activateUserLoader } = useAuth();

  const handleActivateAccount = (e) => {
    e.preventDefault();
    activateUserRequest({name, phone});
  }

  return (
    <form onSubmit={handleActivateAccount} className="flex flex-col gap-3 px-10 py-6">
      <h2 className="text-center text-lg font-semibold">Enter your account details</h2>
      <p className="text-center text-sm text-gray-500">
        If you don't have an account, we'll create one for you.
      </p>

    <div className="flex items-center border border-gray-300 rounded-md px-4 py-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter your full name"
          className="flex-grow outline-none text-base"
          autoComplete="name"
          required
        />
      </div>
      <div className="flex items-center border border-gray-300 rounded-md px-4 py-3">
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Enter your phone number"
          className="flex-grow outline-none text-base"
          inputMode="numeric"
          autoComplete="tel-national"
          pattern="[0-9]{10}"
          maxLength={10}
          required
        />
      </div>


      <button
        type="submit"
        disabled={activateUserLoader}
        className="w-full cursor-pointer text-white bg-black py-2 rounded-md text-lg hover:bg-gray-800 transition disabled:opacity-60"
      >
        {activateUserLoader ? "Saving..." : "Create Account"}
      </button>

      <p className="text-[#c4c5c5] text-center m-auto text-[12px]">
        By entering your email id, you're agreeing to our{" "}
        Terms of Service and Privacy Policy. Thanks!
      </p>
    </form>
  );
};

export default StepAccountCreation;
