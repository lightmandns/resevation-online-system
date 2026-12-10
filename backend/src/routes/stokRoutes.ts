import { Router } from 'express';
import { authenticateJwt, authorizeRoles } from '../middleware/v1AuthMiddleware.js';
import {
  listIngredientReceipts,
  createIngredientReceipt,
  listInventoryStocks,
  updateInventoryStock,
} from '../controllers/stokController.js';

const router = Router();

// E42–E43: Bahan Masuk (Petugas Inventaris dan Manajer)
router.get(
  '/ingredient-receipts',
  authenticateJwt,
  authorizeRoles('Petugas Inventaris', 'Manajer'),
  listIngredientReceipts
);
router.post(
  '/ingredient-receipts',
  authenticateJwt,
  authorizeRoles('Petugas Inventaris', 'Manajer'),
  createIngredientReceipt
);

// E44–E45: Stok Gudang (Petugas Inventaris dan Manajer)
router.get(
  '/inventory/stocks',
  authenticateJwt,
  authorizeRoles('Petugas Inventaris', 'Manajer'),
  listInventoryStocks
);
router.patch(
  '/inventory/stocks/:id',
  authenticateJwt,
  authorizeRoles('Petugas Inventaris', 'Manajer'),
  updateInventoryStock
);

export default router;
