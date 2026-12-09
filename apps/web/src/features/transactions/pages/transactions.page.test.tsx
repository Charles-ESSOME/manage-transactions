import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../../test/render';
import { ApiError } from '../../../shared/http/api-error';
import type { TransactionPage } from '../schemas/transaction.schemas';

const getTransactions = vi.fn();
vi.mock('../api/transactions.api', () => ({
  getTransactions: (...args: unknown[]) => getTransactions(...args),
}));

const { TransactionsPage } = await import('./transactions.page');

function page(overrides: Partial<TransactionPage['meta']> = {}, data: TransactionPage['data'] = []): TransactionPage {
  return { data, meta: { page: 1, limit: 20, total: data.length, totalPages: 1, ...overrides } };
}

// Pas de remise à zéro globale du mock : chaque test pose sa propre implémentation, et un
// \$mockReset\$ entre deux rendus laisse le cache rappeler une implémentation déjà remplacée.
describe('TransactionsPage list states', () => {
  it('shows a skeleton while loading', async () => {
    getTransactions.mockResolvedValue(page());
    renderWithProviders(<TransactionsPage />);

    // Le premier rendu est synchrone et la requête est encore en attente.
    expect(screen.getByRole('status', { name: /loading transactions/i })).toBeInTheDocument();

    // On laisse la requête aboutir : une promesse en suspens laisserait le test fuiter.
    await screen.findByRole('heading', { name: 'No transactions yet' });
    expect(screen.queryByRole('status', { name: /loading transactions/i })).not.toBeInTheDocument();
  });

  it('shows the server message and a retry button on error', async () => {
    // Le rejet doit naître à l'appel de la requête, pas à la construction du test :
    // une promesse rejetée créée d'avance est signalée comme non gérée.
    getTransactions.mockImplementation(async () => {
      throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Service temporarily unavailable.', null);
    });
    renderWithProviders(<TransactionsPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Service temporarily unavailable.');
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('distinguishes an empty ledger and links to transaction creation', async () => {
    getTransactions.mockResolvedValue(page());
    renderWithProviders(<TransactionsPage />);
    expect(await screen.findByRole('heading', { name: 'No transactions yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create your first transaction' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reset/i })).not.toBeInTheDocument();
  });

  it('distinguishes an empty search result and offers to reset filters', async () => {
    getTransactions.mockResolvedValue(page());
    renderWithProviders(<TransactionsPage />, { route: '/transactions?q=not-found' });
    expect(await screen.findByRole('heading', { name: /no results for “not-found”/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reset filters/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Create your first transaction' })).not.toBeInTheDocument();
  });

  it('does not claim that the ledger is empty beyond the last page', async () => {
    getTransactions.mockResolvedValue(page({ page: 999, total: 105, totalPages: 6 }));
    renderWithProviders(<TransactionsPage />, { route: '/transactions?page=999' });
    expect(await screen.findByRole('heading', { name: /this page is no longer available/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'No transactions yet' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /go to page 6/i })).toBeInTheDocument());
  });

  it('numbers each row according to the current page and result count', async () => {
    getTransactions.mockResolvedValue(
      page(
        { page: 2, limit: 20, total: 42, totalPages: 3 },
        [
          {
            id: '11111111-1111-4111-8111-111111111111',
            reference: 'TXN-00000022',
            type: 'DEPOSIT',
            amount: '1500.00',
            currency: 'XAF',
            counterparty: 'Awa Ndiaye',
            description: null,
            status: 'PENDING',
            rejectionReason: null,
            createdAt: '2026-12-09T08:00:00.000Z',
            updatedAt: '2026-12-09T08:00:00.000Z',
            decidedAt: null,
          },
          {
            id: '22222222-2222-4222-8222-222222222222',
            reference: 'TXN-00000021',
            type: 'TRANSFER',
            amount: '2500.00',
            currency: 'XAF',
            counterparty: 'Mamadou Diallo',
            description: null,
            status: 'APPROVED',
            rejectionReason: null,
            createdAt: '2026-12-08T08:00:00.000Z',
            updatedAt: '2026-12-08T08:00:00.000Z',
            decidedAt: '2026-12-08T09:00:00.000Z',
          },
        ],
      ),
    );
    renderWithProviders(<TransactionsPage />, { route: '/transactions?page=2' });
    expect(await screen.findByText('TXN-00000022')).toBeInTheDocument();
    expect(screen.getByText('#21')).toBeInTheDocument();
    expect(screen.getByText('#22')).toBeInTheDocument();
  });
});
