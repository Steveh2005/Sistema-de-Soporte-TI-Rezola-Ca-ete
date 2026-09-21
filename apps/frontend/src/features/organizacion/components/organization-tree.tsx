import { AccountTreeOutlined, ExpandMore } from '@mui/icons-material';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  Stack,
  Typography,
} from '@mui/material';

type Node = { id: number; parentId: number | null; label: string; detail?: string };
export function OrganizationTree({
  nodes,
  onSelect,
}: {
  nodes: Node[];
  onSelect?: (id: number) => void;
}): React.JSX.Element {
  const children = (parent: number | null): Node[] =>
    nodes.filter((node) => node.parentId === parent);
  const branch = (node: Node): React.JSX.Element => {
    const nested = children(node.id);
    return nested.length ? (
      <Accordion
        key={node.id}
        disableGutters
        elevation={0}
        sx={{ borderLeft: 1, borderColor: 'divider', ml: 1 }}
      >
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <AccountTreeOutlined fontSize="small" />
            <Typography sx={{ fontWeight: 600 }}>{node.label}</Typography>
            {node.detail ? (
              <Typography variant="caption" color="text.secondary">
                {node.detail}
              </Typography>
            ) : null}
          </Stack>
        </AccordionSummary>
        <AccordionDetails sx={{ pt: 0 }}>{nested.map(branch)}</AccordionDetails>
      </Accordion>
    ) : (
      <Button
        key={node.id}
        color="inherit"
        onClick={() => onSelect?.(node.id)}
        sx={{
          display: 'flex',
          justifyContent: 'flex-start',
          width: '100%',
          ml: 1,
          py: 1,
          textTransform: 'none',
        }}
      >
        {node.label}
      </Button>
    );
  };
  return (
    <Stack role="tree" aria-label="Jerarquía organizacional">
      {children(null).map(branch)}
    </Stack>
  );
}
