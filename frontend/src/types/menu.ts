export type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: string;
  is_available: boolean;
};

export type Menu = {
  restaurant_id: string;
  currency: string;
  items: MenuItem[];
};

export type CreateMenuItemRequest = {
  name: string;
  category: string;
  price: string;
  description: string;
  is_available: boolean;
};

// The backend can't change a description after creation
export type UpdateMenuItemRequest = Partial<Omit<CreateMenuItemRequest, "description">>;
