import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Car } from "lucide-react";

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-hyundai-slate p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-card border border-slate-200 p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-hyundai-navy text-white flex items-center justify-center mx-auto">
          <Car className="w-7 h-7 text-hyundai-blue" />
        </div>
        <div className="text-5xl font-bold text-hyundai-navy">404</div>
        <h1 className="text-xl font-bold text-slate-800">Page Not Found</h1>
        <p className="text-sm text-slate-500">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-hyundai-navy hover:bg-hyundai-navy-light text-white text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
};
