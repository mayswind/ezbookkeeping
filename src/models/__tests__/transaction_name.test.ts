import { describe, expect, it } from 'vitest';

import { TransactionType } from '@/core/transaction.ts';

import { type TransactionInfoResponse, Transaction } from '@/models/transaction.ts';
import { type TransactionTemplateInfoResponse, TransactionTemplate } from '@/models/transaction_template.ts';
import { ImportTransaction } from '@/models/imported_transaction.ts';

import { isTransactionEquals, isTransactionsEquals, setTransactionModelByTransaction } from '@/lib/transaction.ts';

function createResponse(name: string, comment: string = 'a comment'): TransactionInfoResponse {
    return {
        id: '1',
        timeSequenceId: '100',
        type: TransactionType.Expense,
        categoryId: '10',
        time: 1700000000,
        utcOffset: 0,
        sourceAccountId: '2',
        destinationAccountId: '0',
        sourceAmount: 500,
        destinationAmount: 0,
        hideAmount: false,
        tagIds: [],
        name: name,
        comment: comment,
        editable: true
    };
}

function createTemplateResponse(title: string, transactionName: string): TransactionTemplateInfoResponse {
    return {
        id: '5',
        timeSequenceId: '',
        type: TransactionType.Expense,
        categoryId: '10',
        time: 0,
        utcOffset: 0,
        sourceAccountId: '2',
        destinationAccountId: '0',
        sourceAmount: 500,
        destinationAmount: 0,
        hideAmount: false,
        tagIds: [],
        comment: 'tpl comment',
        editable: true,
        templateType: 1,
        name: title,
        transactionName: transactionName,
        displayOrder: 1,
        hidden: false
    };
}

describe('Transaction name', () => {
    it('maps the API name into the model and back into create and modify requests', () => {
        const transaction = Transaction.of(createResponse('Starbucks'));

        expect(transaction.transactionName).toBe('Starbucks');
        expect(transaction.toCreateRequest('session').name).toBe('Starbucks');
        expect(transaction.toModifyRequest().name).toBe('Starbucks');
    });

    it('defaults to an empty name for a new transaction', () => {
        const transaction = Transaction.createNewTransaction(TransactionType.Expense, 0, 'UTC', 0);

        expect(transaction.transactionName).toBe('');
        expect(transaction.toCreateRequest('session').name).toBe('');
    });

    it('keeps the name when an existing model is cloned through Transaction.of', () => {
        const original = Transaction.of(createResponse('Starbucks'));
        const clone = Transaction.of(original);

        expect(clone.transactionName).toBe('Starbucks');
    });

    it('round-trips the name through a draft, and tolerates an old draft without one', () => {
        const draft = Transaction.of(createResponse('Starbucks')).toTransactionDraft();

        expect(draft?.name).toBe('Starbucks');
        expect(Transaction.ofDraft(draft)?.transactionName).toBe('Starbucks');
        expect(Transaction.ofDraft({ type: TransactionType.Expense, comment: 'old draft' })?.transactionName).toBe('');
    });

    it('copies the name in setTransactionModelByTransaction', () => {
        const source = Transaction.of(createResponse('Starbucks'));
        const target = Transaction.createNewTransaction(TransactionType.Expense, 0, 'UTC', 0);

        setTransactionModelByTransaction(target, source, {}, {}, [], {}, {}, '', {}, false);

        expect(target.transactionName).toBe('Starbucks');
    });

    it('lets a URL option prefill the name', () => {
        const target = Transaction.createNewTransaction(TransactionType.Expense, 0, 'UTC', 0);

        setTransactionModelByTransaction(target, null, {}, {}, [], {}, {}, '', { name: 'From URL' }, false);

        expect(target.transactionName).toBe('From URL');
    });

    it('treats a name-only change as a difference', () => {
        expect(isTransactionEquals(createResponse('A'), createResponse('A'))).toBe(true);
        expect(isTransactionEquals(createResponse('A'), createResponse('B'))).toBe(false);

        // model objects (transactionName) compared with API responses (name)
        expect(isTransactionEquals(Transaction.of(createResponse('A')), createResponse('A'))).toBe(true);
        expect(isTransactionEquals(Transaction.of(createResponse('A')), createResponse('B'))).toBe(false);
        expect(isTransactionsEquals([Transaction.of(createResponse('A'))], [Transaction.of(createResponse('B'))])).toBe(false);
    });
});

describe('TransactionTemplate name', () => {
    it('keeps the template title and the transaction name separate', () => {
        const template = TransactionTemplate.ofTemplate(createTemplateResponse('Morning coffee', 'Starbucks'));

        expect(template.name).toBe('Morning coffee');
        expect(template.transactionName).toBe('Starbucks');
    });

    it('sends the title as name and the transaction name as transactionName', () => {
        const template = TransactionTemplate.ofTemplate(createTemplateResponse('Morning coffee', 'Starbucks'));

        const create = template.toTemplateCreateRequest('session');
        expect(create.name).toBe('Morning coffee');
        expect(create.transactionName).toBe('Starbucks');

        const modify = template.toTemplateModifyRequest();
        expect(modify.name).toBe('Morning coffee');
        expect(modify.transactionName).toBe('Starbucks');
    });

    it('carries the transaction name, not a title, when a transaction is saved as a template', () => {
        const transaction = Transaction.of(createResponse('Starbucks'));
        const template = TransactionTemplate.createNewTransactionTemplate(transaction);

        expect(template.name).toBe('');
        expect(template.transactionName).toBe('Starbucks');
    });

    it('does not put the template title into the transaction when a template is applied', () => {
        const template = TransactionTemplate.ofTemplate(createTemplateResponse('Morning coffee', 'Starbucks'));
        const target = Transaction.createNewTransaction(TransactionType.Expense, 0, 'UTC', 0);

        setTransactionModelByTransaction(target, template, {}, {}, [], {}, {}, '', {}, false);

        expect(target.transactionName).toBe('Starbucks');
    });

    it('does not put the template title into a transaction snapshot taken with Transaction.of', () => {
        const template = TransactionTemplate.ofTemplate(createTemplateResponse('Morning coffee', 'Starbucks'));

        expect(Transaction.of(template).transactionName).toBe('Starbucks');
    });
});

describe('ImportTransaction name', () => {
    function createImported(name: string): ImportTransaction {
        return ImportTransaction.of({
            type: TransactionType.Expense,
            categoryId: '10',
            originalCategoryName: 'Food',
            time: 0,
            utcOffset: 0,
            sourceAccountId: '2',
            originalSourceAccountName: 'Cash',
            originalSourceAccountCurrency: 'USD',
            sourceAmount: 100,
            tagIds: [],
            originalTagNames: [],
            name: name,
            comment: ''
        }, 0);
    }

    it('carries the name into the create request', () => {
        expect(createImported('Starbucks').toCreateRequest().name).toBe('Starbucks');
    });

    it('is valid at 128 characters and invalid at 129', () => {
        expect(createImported('a'.repeat(128)).valid).toBe(true);
        expect(createImported('a'.repeat(129)).valid).toBe(false);
    });
});
