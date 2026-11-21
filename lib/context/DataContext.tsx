/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { createContext, useContext, useState } from "react";

type DataContextType = {
  companies: any[];
  setCompanies: React.Dispatch<React.SetStateAction<any[]>>;
  subscriptions: any[];
  setSubscriptions: React.Dispatch<React.SetStateAction<any[]>>;
  payments: any[];
  setPayments: React.Dispatch<React.SetStateAction<any[]>>;
  invoices: any[];
  setInvoices: React.Dispatch<React.SetStateAction<any[]>>;
  tickets: any[];
  setTickets: React.Dispatch<React.SetStateAction<any[]>>;
  adminUsers: any[];
  setAdminUsers: React.Dispatch<React.SetStateAction<any[]>>;
  plans: any[];
  setPlans: React.Dispatch<React.SetStateAction<any[]>>;
  showAddCompanyModal: boolean;
  setShowAddCompanyModal: (show: boolean) => void;
  showSearchModal: boolean;
  setShowSearchModal: (show: boolean) => void;
};

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [companies, setCompanies] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [showAddCompanyModal, setShowAddCompanyModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  return (
    <DataContext.Provider value={{
      companies, setCompanies, subscriptions, setSubscriptions, payments, setPayments,
      invoices, setInvoices, tickets, setTickets, adminUsers, setAdminUsers, plans, setPlans,
      showAddCompanyModal, setShowAddCompanyModal, showSearchModal, setShowSearchModal,
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error("useData must be used within a DataProvider");
  return context;
}
