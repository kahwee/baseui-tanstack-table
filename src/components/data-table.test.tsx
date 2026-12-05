import { createColumnHelper, type StockFeatures } from '@tanstack/react-table'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { BaseProvider, LightTheme } from 'baseui'
import { Client as Styletron } from 'styletron-engine-atomic'
import { Provider as StyletronProvider } from 'styletron-react'
import { describe, expect, it } from 'vitest'
import type { DataTableColumns } from '../types'
import { CheckboxTable } from './checkbox-table'
import { DataTable } from './data-table'

// Create a wrapper component with necessary providers
const engine = new Styletron()

interface TestData {
  firstName: string
  lastName: string
  age: number
}

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <StyletronProvider value={engine}>
    <BaseProvider theme={LightTheme}>{children}</BaseProvider>
  </StyletronProvider>
)

const columnHelper = createColumnHelper<StockFeatures, TestData>()

const testColumns = [
  columnHelper.accessor('firstName', {
    header: 'First Name',
    cell: (info) => info.getValue(),
  }),
  columnHelper.accessor('lastName', {
    header: 'Last Name',
    cell: (info) => info.getValue(),
  }),
  columnHelper.accessor('age', {
    header: 'Age',
    cell: (info) => info.getValue(),
  }),
]

const testData: TestData[] = [
  { firstName: 'John', lastName: 'Doe', age: 30 },
  { firstName: 'Jane', lastName: 'Smith', age: 25 },
]

describe.each([
  { name: 'DataTable', Component: DataTable, columnCount: 3 },
  { name: 'CheckboxTable', Component: CheckboxTable, columnCount: 4 },
])('$name grouped columns', ({ Component, columnCount }) => {
  const groupedColumns: DataTableColumns<TestData> = [
    {
      header: 'Person',
      columns: [
        { accessorKey: 'firstName', header: 'First Name' },
        { accessorKey: 'lastName', header: 'Last Name' },
        { accessorKey: 'age', header: 'Age' },
      ],
    },
  ]

  it.each([false, true])('spans every leaf column in the status row (loading: %s)', (isLoading) => {
    render(
      <Wrapper>
        <Component data={[]} columns={groupedColumns} isLoading={isLoading} />
      </Wrapper>,
    )

    const message = screen.getByText(isLoading ? 'Loading data...' : 'No data available')
    expect(message.closest('td')).toHaveAttribute('colspan', String(columnCount))
  })
})

describe('DataTable', () => {
  it('renders table headers correctly', () => {
    render(
      <Wrapper>
        <DataTable data={testData} columns={testColumns} />
      </Wrapper>,
    )

    expect(screen.getByText('First Name')).toBeInTheDocument()
    expect(screen.getByText('Last Name')).toBeInTheDocument()
    expect(screen.getByText('Age')).toBeInTheDocument()
  })

  it('renders table data correctly', () => {
    render(
      <Wrapper>
        <DataTable data={testData} columns={testColumns} />
      </Wrapper>,
    )

    expect(screen.getByText('John')).toBeInTheDocument()
    expect(screen.getByText('Doe')).toBeInTheDocument()
    expect(screen.getByText('30')).toBeInTheDocument()
    expect(screen.getByText('Jane')).toBeInTheDocument()
    expect(screen.getByText('Smith')).toBeInTheDocument()
    expect(screen.getByText('25')).toBeInTheDocument()
  })

  it('displays loading message when isLoading is true', () => {
    render(
      <Wrapper>
        <DataTable data={[]} columns={testColumns} isLoading={true} />
      </Wrapper>,
    )

    expect(screen.getByText('Loading data...')).toBeInTheDocument()
  })

  it('displays empty message when no data is available', () => {
    const customEmptyMessage = 'No records found'
    render(
      <Wrapper>
        <DataTable data={[]} columns={testColumns} emptyMessage={customEmptyMessage} />
      </Wrapper>,
    )

    expect(screen.getByText(customEmptyMessage)).toBeInTheDocument()
  })

  it('renders search bar by default', () => {
    render(
      <Wrapper>
        <DataTable data={testData} columns={testColumns} searchPlaceholder="Search users..." />
      </Wrapper>,
    )

    expect(screen.getByPlaceholderText('Search users...')).toBeInTheDocument()
  })

  it('hides search bar when showSearchBar is false', () => {
    render(
      <Wrapper>
        <DataTable
          data={testData}
          columns={testColumns}
          searchPlaceholder="Search users..."
          showSearchBar={false}
        />
      </Wrapper>,
    )

    expect(screen.queryByPlaceholderText('Search users...')).not.toBeInTheDocument()
  })

  it('searches typed data fields without requiring a matching column', async () => {
    const records = [
      { firstName: 'John', lastName: 'Doe', age: 30, details: { city: 'Seattle' } },
      { firstName: 'Jane', lastName: 'Smith', age: 25, details: { city: 'Portland' } },
    ]
    const recordColumn = createColumnHelper<StockFeatures, (typeof records)[number]>()
    const columns = [recordColumn.accessor('firstName', { header: 'First Name' })]
    render(
      <Wrapper>
        <DataTable data={records} columns={columns} searchFields={['details.city']} />
      </Wrapper>,
    )

    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'Portland' } })

    expect(screen.getByText('Jane')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('John')).not.toBeInTheDocument())
  })

  it.each([{ searchFields: undefined }, { searchFields: ['firstName'] as const }])(
    'ignores surrounding search whitespace with $searchFields',
    ({ searchFields }) => {
      render(
        <Wrapper>
          <DataTable data={testData} columns={testColumns} searchFields={searchFields} />
        </Wrapper>,
      )

      fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: '  Jane  ' } })
      expect(screen.getByText('Jane')).toBeInTheDocument()
      expect(screen.queryByText('John')).not.toBeInTheDocument()

      fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: '   ' } })
      expect(screen.getByText('John')).toBeInTheDocument()
      expect(screen.getByText('Jane')).toBeInTheDocument()
    },
  )

  it('sorts rows when a column header is clicked', () => {
    render(
      <Wrapper>
        <DataTable data={testData} columns={testColumns} />
      </Wrapper>,
    )

    fireEvent.click(screen.getByText('First Name'))
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('Jane')
  })
})

describe('CheckboxTable', () => {
  it('filters rows while keeping the selection column', () => {
    render(
      <Wrapper>
        <CheckboxTable data={testData} columns={testColumns} searchFields={['lastName']} />
      </Wrapper>,
    )

    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'Smith' } })

    expect(screen.getByText('Jane')).toBeInTheDocument()
    expect(screen.queryByText('John')).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Select row 1' })).toBeInTheDocument()
  })
})
