type EstateSaleDeletionClient = {
  soldItem: {
    deleteMany(args: { where: { estateSaleId: number } }): Promise<unknown>;
  };
  estateSale: {
    delete(args: { where: { id: number } }): Promise<unknown>;
  };
};

/**
 * Remove a sale and its sold items.
 * This must run inside a database transaction so a partial deletion cannot
 * leave the sale in an inconsistent state.
 */
export async function deleteEstateSaleRecords(
  client: EstateSaleDeletionClient,
  saleId: number
) {
  await client.soldItem.deleteMany({ where: { estateSaleId: saleId } });
  await client.estateSale.delete({ where: { id: saleId } });
}
