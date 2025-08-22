import { zodResolver } from '@hookform/resolvers/zod';
import { type FunctionComponent, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import z from 'zod';
import { Button } from '@/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardTitle,
} from '@/components/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/form';
import { FormBody } from '@/components/form/body';
import { HiveIcon } from '@/components/icon';
import { Input } from '@/components/input';

export const schema = z.object({
  token: z.string().min(1),
});

export const SignIn: FunctionComponent<{
  errors?: Array<{ field: string; message: string }>;
}> = ({ errors }) => {
  const form = useForm<z.input<typeof schema>>({
    // biome-ignore lint/suspicious/noExplicitAny: Required while zod v4 implementation is not yet supported.
    resolver: zodResolver(schema as any),
    defaultValues: {
      token: '',
    },
  });

  useEffect(() => {
    if (errors) {
      for (const error of errors) {
        form.setError(error.field as 'token', {
          message: error.message,
        });
      }
    }
  }, [form, errors]);

  const submit = form.handleSubmit(async (data) =>
    fetch('/auth/sign-in', {
      method: 'POST',
      body: JSON.stringify({
        token: data.token,
      }),
      headers: {
        'Content-Type': 'application/json',
      },
    }),
  );

  return (
    <Card className='w-full max-w-sm'>
      <div className='flex flex-col items-center gap-5 px-6 py-3'>
        <div className='flex items-center justify-center gap-3'>
          <div className='flex aspect-square size-12 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
            <HiveIcon size={24} />
          </div>
        </div>

        <div className='flex flex-col items-center gap-2'>
          <CardTitle>Sign In</CardTitle>
          <CardDescription>Please enter your API Key to continue.</CardDescription>
        </div>
      </div>

      <CardContent>
        <Form {...form}>
          <form
            id='sign-in'
            onSubmit={submit}>
            <FormBody>
              <FormField
                control={form.control}
                name='token'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>API Key</FormLabel>
                    <FormControl>
                      <Input
                        placeholder='app_4ba23bed31584f228e12ca045842bfe8'
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormBody>

            {/* <div className='flex flex-col gap-6'>
              <div className='grid gap-2'>
                <Label htmlFor='token'>API Key</Label>
                <Input
                  id='token'
                  name='token'
                  type='text'
                  placeholder='app_4ba23bed31584f228e12ca045842bfe8'
                  required
                />
              </div>
            </div> */}
          </form>
        </Form>
      </CardContent>

      <CardFooter className='flex-col gap-2'>
        <Button
          type='submit'
          form='sign-in'
          className='w-full'>
          Sign In
        </Button>
      </CardFooter>
    </Card>
  );
};
